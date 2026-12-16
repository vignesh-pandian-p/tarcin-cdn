const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PassThrough } = require('stream');
const { v4: uuidv4 } = require('uuid');

const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Workspace = require('../models/Workspace');
const UploadSession = require('../models/UploadSession');
const { resolveUploadPolicy, getProviderInstance, getStorageConfig } = require('../storage');
const { checkQuotaHeadroom, reserveUserQuota, releaseUserQuota } = require('../utils/quotaHelper');
const { detectAssetType, replaceAssetContent } = require('../utils/assetReplace');
const { getCdnBaseUrl } = require('../utils/cdnHeaders');
const { invalidateSet } = require('../utils/redisCache');
const { indexAssetSearchTextAsync } = require('../utils/textIndexer');

const router = express.Router();
const roleHierarchy = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };
const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_CHUNKED_TOTAL_BYTES = 1024 * 1024 * 1024; // 1 GB max for chunked uploads

function normalizeId(val) {
    if (!val || val === 'null' || val === 'undefined') return null;
    return val;
}

function buildSequentialChunkStream(tempDir, totalChunks) {
    const output = new PassThrough();
    (async () => {
        try {
            for (let i = 0; i < totalChunks; i++) {
                const chunkPath = path.join(tempDir, `chunk_${i}`);
                await new Promise((resolve, reject) => {
                    const rs = fs.createReadStream(chunkPath);
                    rs.on('error', reject);
                    rs.on('end', resolve);
                    rs.on('data', (chunk) => {
                        if (!output.write(chunk)) {
                            rs.pause();
                            output.once('drain', () => rs.resume());
                        }
                    });
                });
            }
            output.end();
        } catch (err) {
            output.destroy(err);
        }
    })();
    return output;
}

// POST /api/uploads/init
router.post('/init', authMiddleware, async (req, res) => {
    try {
        const originalName = String(req.body?.originalName || '').trim();
        const mimeType = String(req.body?.mimeType || 'application/octet-stream').trim();
        const totalSize = Number(req.body?.totalSize);
        const requestedChunkSize = Number(req.body?.chunkSize) || DEFAULT_CHUNK_SIZE;
        const folderId = normalizeId(req.body?.folderId);
        const workspaceId = normalizeId(req.body?.workspaceId);
        const replaceAssetId = normalizeId(req.body?.replaceAssetId);

        if (!originalName) {
            return res.status(400).json({ message: 'originalName is required' });
        }
        if (!Number.isFinite(totalSize) || totalSize <= 0) {
            return res.status(400).json({ message: 'Valid totalSize is required' });
        }
        if (totalSize > MAX_CHUNKED_TOTAL_BYTES) {
            return res.status(413).json({ message: 'File exceeds maximum 1 GB chunked upload limit' });
        }

        if (workspaceId) {
            const ws = await Workspace.findById(workspaceId).lean();
            if (!ws) return res.status(404).json({ message: 'Workspace not found' });
            const member = ws.members?.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy.Member) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        }

        if (replaceAssetId) {
            const targetAsset = await Asset.findById(replaceAssetId).lean();
            if (!targetAsset) return res.status(404).json({ message: 'Target asset not found' });
            const expectedExt = path.extname(targetAsset.filename || targetAsset.originalName || '').toLowerCase();
            const incomingExt = path.extname(originalName).toLowerCase();
            if (expectedExt && incomingExt !== expectedExt) {
                return res.status(400).json({
                    message: `Invalid file format. Only "${expectedExt}" files can replace this asset.`,
                });
            }
        } else {
            const dupFilter = {
                originalName,
                folderId: folderId || null,
                workspaceId: workspaceId || null,
                isTrashed: { $ne: true },
            };
            if (!workspaceId) dupFilter.userId = req.user.userId;
            const existing = await Asset.findOne(dupFilter, { _id: 1 }).lean();
            if (existing) {
                return res.status(400).json({ message: 'File name already exists' });
            }
        }

        const headroom = await checkQuotaHeadroom(req.user.userId, totalSize);
        if (!headroom.ok) {
            return res.status(400).json({ message: 'Storage limit exceeded' });
        }

        const { providerName } = await resolveUploadPolicy({ userId: req.user.userId, workspaceId });
        const chunkSize = Math.min(Math.max(requestedChunkSize, 256 * 1024), 16 * 1024 * 1024);
        const totalChunks = Math.ceil(totalSize / chunkSize);
        const uploadId = uuidv4();
        const tempDir = path.join(os.tmpdir(), 'tarcin-chunks', uploadId);
        await fs.promises.mkdir(tempDir, { recursive: true });

        await UploadSession.create({
            uploadId,
            userId: req.user.userId,
            workspaceId: workspaceId || null,
            folderId: folderId || null,
            replaceAssetId: replaceAssetId || null,
            originalName,
            mimeType,
            totalSize,
            chunkSize,
            totalChunks,
            uploadedChunks: [],
            storageProvider: providerName,
            tempDir,
            status: 'pending',
        });

        res.status(201).json({
            uploadId,
            chunkSize,
            totalChunks,
            storageProvider: providerName,
        });
    } catch (err) {
        console.error('[chunkUploads/init] error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Failed to initialize upload' });
    }
});

// GET /api/uploads/:uploadId/status
router.get('/:uploadId/status', authMiddleware, async (req, res) => {
    try {
        const session = await UploadSession.findOne({ uploadId: req.params.uploadId, userId: req.user.userId }).lean();
        if (!session) return res.status(404).json({ message: 'Upload session not found' });

        res.json({
            uploadId: session.uploadId,
            status: session.status,
            totalChunks: session.totalChunks,
            uploadedChunks: session.uploadedChunks || [],
            chunkSize: session.chunkSize,
            totalSize: session.totalSize,
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to read upload status' });
    }
});

// PUT /api/uploads/:uploadId/chunk?index=N
router.put(
    '/:uploadId/chunk',
    authMiddleware,
    express.raw({ type: '*/*', limit: '20mb' }),
    async (req, res) => {
        try {
            const index = parseInt(String(req.query.index ?? ''), 10);
            const session = await UploadSession.findOne({ uploadId: req.params.uploadId, userId: req.user.userId });
            if (!session) return res.status(404).json({ message: 'Upload session not found' });
            if (session.status !== 'pending') {
                return res.status(409).json({ message: `Upload session is ${session.status}` });
            }
            if (!Number.isInteger(index) || index < 0 || index >= session.totalChunks) {
                return res.status(400).json({ message: 'Invalid chunk index' });
            }
            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                return res.status(400).json({ message: 'Empty chunk payload' });
            }

            await fs.promises.mkdir(session.tempDir, { recursive: true });
            const chunkPath = path.join(session.tempDir, `chunk_${index}`);
            await fs.promises.writeFile(chunkPath, req.body);

            const updated = await UploadSession.findOneAndUpdate(
                { _id: session._id },
                { $addToSet: { uploadedChunks: index } },
                { returnDocument: 'after' }
            ).lean();

            res.json({
                index,
                receivedBytes: req.body.length,
                uploadedChunks: updated.uploadedChunks,
                totalChunks: updated.totalChunks,
            });
        } catch (err) {
            console.error('[chunkUploads/chunk] error:', err);
            res.status(500).json({ message: 'Chunk write failed' });
        }
    }
);

// POST /api/uploads/:uploadId/complete
router.post('/:uploadId/complete', authMiddleware, async (req, res) => {
    let reservedQuota = 0;
    let uploadedObject = null;
    try {
        const session = await UploadSession.findOne({ uploadId: req.params.uploadId, userId: req.user.userId });
        if (!session) return res.status(404).json({ message: 'Upload session not found' });
        if (session.status !== 'pending') {
            return res.status(409).json({ message: `Upload session is ${session.status}` });
        }

        const missing = [];
        for (let i = 0; i < session.totalChunks; i++) {
            const chunkPath = path.join(session.tempDir, `chunk_${i}`);
            if (!fs.existsSync(chunkPath)) {
                missing.push(i);
            }
        }
        if (missing.length > 0) {
            return res.status(400).json({
                message: `Missing ${missing.length} chunk(s)`,
                missingChunks: missing,
            });
        }

        session.status = 'assembling';
        await session.save();

        const storageConfig = session.storageProvider === 'gridfs' ? null : await getStorageConfig();
        const provider = getProviderInstance(session.storageProvider);
        const readStream = buildSequentialChunkStream(session.tempDir, session.totalChunks);

        uploadedObject = await provider.putStream(
            {
                userId: session.userId,
                workspaceId: session.workspaceId,
                folderId: session.folderId,
            },
            readStream,
            {
                originalName: session.originalName,
                mimeType: session.mimeType,
            },
            storageConfig
        );

        let resultAsset;
        if (session.replaceAssetId) {
            const targetAsset = await Asset.findById(session.replaceAssetId);
            resultAsset = await replaceAssetContent({
                asset: targetAsset,
                file: {
                    originalname: session.originalName,
                    mimetype: session.mimeType,
                    size: uploadedObject.size,
                    filename: uploadedObject.filename,
                    storageProvider: uploadedObject.storageProvider,
                    storageKey: uploadedObject.storageKey,
                    checksum: uploadedObject.checksum,
                    providerMeta: uploadedObject.providerMeta || {},
                    gridFsId: uploadedObject.providerMeta?.gridFsId || null,
                },
                actorUser: req.user,
                requestedOriginalName: req.body?.originalName,
                req,
            });
        } else {
            const quotaRes = await reserveUserQuota(session.userId, uploadedObject.size);
            if (!quotaRes.ok && quotaRes.exceeded) {
                await provider.deleteObject(uploadedObject, storageConfig).catch(() => {});
                session.status = 'aborted';
                await session.save();
                return res.status(400).json({ message: 'Storage limit exceeded' });
            }
            reservedQuota = quotaRes.reserved || 0;

            const type = detectAssetType(session.mimeType, session.originalName);
            const cdnUrl = `${getCdnBaseUrl()}/${session.userId}/${uploadedObject.filename}`;

            resultAsset = await Asset.create({
                userId: session.userId,
                filename: uploadedObject.filename,
                originalName: session.originalName,
                mimeType: session.mimeType,
                size: uploadedObject.size,
                type,
                cdnUrl,
                storageProvider: uploadedObject.storageProvider,
                storageKey: uploadedObject.storageKey,
                storageMeta: uploadedObject.providerMeta || {},
                checksum: uploadedObject.checksum || null,
                folderId: session.folderId || null,
                workspaceId: session.workspaceId || null,
            });

            indexAssetSearchTextAsync(resultAsset);
            const io = req.app.get('io');
            if (io) {
                const room = resultAsset.workspaceId ? resultAsset.workspaceId.toString() : resultAsset.userId.toString();
                await invalidateSet(`keys:images:${room}`);
                io.to(room).emit('ASSET_CREATED', resultAsset);
            }
        }

        session.status = 'completed';
        await session.save();
        await fs.promises.rm(session.tempDir, { recursive: true, force: true }).catch(() => {});

        res.status(session.replaceAssetId ? 200 : 201).json({
            message: 'Chunked upload completed',
            image: resultAsset,
        });
    } catch (err) {
        if (reservedQuota > 0) {
            await releaseUserQuota(req.user.userId, reservedQuota).catch(() => {});
        }
        if (uploadedObject && err?.status) {
            const provider = getProviderInstance(uploadedObject.storageProvider);
            const cfg = uploadedObject.storageProvider === 'gridfs' ? null : await getStorageConfig().catch(() => null);
            await provider.deleteObject(uploadedObject, cfg).catch(() => {});
        }
        console.error('[chunkUploads/complete] error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Failed to finalize upload' });
    }
});

// DELETE /api/uploads/:uploadId — Abort session & remove staged chunks
router.delete('/:uploadId', authMiddleware, async (req, res) => {
    try {
        const session = await UploadSession.findOneAndDelete({
            uploadId: req.params.uploadId,
            userId: req.user.userId,
        });
        if (!session) return res.status(404).json({ message: 'Upload session not found' });

        await fs.promises.rm(session.tempDir, { recursive: true, force: true }).catch(() => {});
        res.json({ message: 'Upload aborted' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to abort upload' });
    }
});

module.exports = router;
