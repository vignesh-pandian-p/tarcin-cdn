const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const User = require('../models/User');
const { updateUserUsage, reserveUserQuota, releaseUserQuota } = require('../utils/quotaHelper');
const { createPreUploadGuard } = require('../utils/uploadPrecheck');
const { getCdnBaseUrl } = require('../utils/cdnHeaders');
const { resolveAssetProvider, resolveUploadPolicy } = require('../storage');
const preUploadGuard = createPreUploadGuard({ checkDuplicate: true });
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');

const { deleteGridFSFile } = require('../utils/gridfsHelper');
const {
    assetUploadMiddleware,
    detectAssetType,
    cleanupUploadedGridFS,
    replaceAssetContent,
    restoreAssetVersion,
    deleteAssetVersion,
} = require('../utils/assetReplace');
const AssetVersion = require('../models/AssetVersion');
const { dispatchWebhookEvent } = require('../utils/webhookDispatcher');
const { isTextSearchableAsset: isTextIndexable, readAssetTextHead, indexAssetSearchTextAsync, MAX_INDEXED_TEXT_CHARS } = require('../utils/textIndexer');

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };
const TEXT_SEARCHABLE_MIME_TYPES = new Set([
    'application/json',
    'application/xml',
    'application/javascript',
    'application/x-sh',
]);
const TEXT_SEARCHABLE_EXTENSIONS = new Set([
    'txt', 'md', 'mdx', 'json', 'xml', 'csv', 'html', 'htm', 'css', 'scss',
    'sass', 'less', 'js', 'ts', 'jsx', 'tsx', 'py', 'java', 'c', 'cpp', 'cs',
    'go', 'rb', 'php', 'swift', 'kt', 'rs', 'r', 'lua', 'pl', 'scala', 'sql',
    'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd', 'yml', 'yaml', 'toml',
    'ini', 'cfg', 'env', 'dockerfile', 'makefile', 'gradle', 'cmake', 'tf',
    'hcl', 'dart', 'vue', 'svelte', 'graphql', 'proto'
]);
const MAX_CONTENT_SEARCH_BYTES = 2 * 1024 * 1024;

const router = express.Router();

function escapeRegex(value = '') {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isTextSearchableAsset(asset) {
    if (!asset?.filename || !asset?.size || asset.size > MAX_CONTENT_SEARCH_BYTES) return false;
    if (asset.type === 'code') return true;
    if (asset.mimeType?.startsWith('text/')) return true;
    if (TEXT_SEARCHABLE_MIME_TYPES.has(asset.mimeType)) return true;

    const ext = path.extname(asset.originalName || '').slice(1).toLowerCase();
    return TEXT_SEARCHABLE_EXTENSIONS.has(ext);
}

async function readGridFsFileText(filename) {
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });

    return new Promise((resolve, reject) => {
        const chunks = [];
        const stream = bucket.openDownloadStreamByName(filename);

        stream.on('data', (chunk) => chunks.push(chunk));
        stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        stream.on('error', reject);
    });
}

async function assetContainsText(asset, needle) {
    if (!needle) return true;
    const lowered = needle.toLowerCase();
    if (typeof asset.searchText === 'string') {
        return asset.searchText.toLowerCase().includes(lowered);
    }
    if (!isTextIndexable(asset)) return false;

    try {
        const text = await readAssetTextHead(asset);
        const normalized = text.slice(0, MAX_INDEXED_TEXT_CHARS);
        Asset.updateOne({ _id: asset._id }, { $set: { searchText: normalized } }).catch(() => {});
        return normalized.toLowerCase().includes(lowered);
    } catch (error) {
        console.warn(`[search] Could not read asset content for ${asset.filename}:`, error.message);
        return false;
    }
}

router.post('/upload', authMiddleware, preUploadGuard, assetUploadMiddleware, workspaceAuth('Member'), async (req, res) => {
    let reservedQuota = 0;
    try {
        if (!req.file) return res.status(400).json({ message: 'No file provided' });

        const folderId = req.body.folderId || null;
        const workspaceId = req.body.workspaceId || null;
        
        // Prevent duplicate file names
        const duplicateFilter = {
            originalName: req.file.originalname,
            folderId: folderId,
            workspaceId: workspaceId,
            isTrashed: { $ne: true }
        };
        if (!workspaceId) duplicateFilter.userId = req.user.userId;
        const existingAsset = await Asset.findOne(duplicateFilter);
        
        if (existingAsset) {
            await deleteGridFSFile(req.file.filename);
            return res.status(400).json({ message: 'File name already exists' });
        }

        const cdnUrl = `${getCdnBaseUrl()}/${req.user.userId}/${req.file.filename}`;
        
        // Detect asset type from mimetype + extension
        const type = detectAssetType(req.file.mimetype, req.file.originalname);

        // Specific size limit for documents (100MB)
        if (type === 'document' && req.file.size > 100 * 1024 * 1024) {
            await deleteGridFSFile(req.file.filename);
            return res.status(400).json({ message: 'Document size exceeds 100MB limit' });
        }

        // ATOMIC STORAGE QUOTA CHECK + RESERVATION
        const quotaRes = await reserveUserQuota(req.user.userId, req.file.size);
        if (!quotaRes.ok && quotaRes.exceeded) {
            await deleteGridFSFile(req.file.filename);
            return res.status(400).json({ message: 'Storage limit exceeded' });
        }
        reservedQuota = quotaRes.reserved || 0;

        const asset = new Asset({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            type,
            cdnUrl,
            storageProvider: req.file.storageProvider || 'gridfs',
            storageKey: req.file.storageKey || req.file.filename,
            storageMeta: req.file.providerMeta || {},
            checksum: req.file.checksum || null,
            folderId: folderId || null,
            workspaceId: workspaceId || null,
        });
        await asset.save();

        res.status(201).json({
            message: `${type.charAt(0).toUpperCase() + type.slice(1)} uploaded successfully`,
            image: asset, // Keeping 'image' key for frontend compatibility for now
        });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        await invalidateSet(`keys:images:${room}`);
        indexAssetSearchTextAsync(asset);
        io.to(room).emit('ASSET_CREATED', asset);
        dispatchWebhookEvent({
            event: 'asset.uploaded',
            userId: asset.userId,
            workspaceId: asset.workspaceId || null,
            data: {
                assetId: asset._id,
                cdnUrl: asset.cdnUrl,
                originalName: asset.originalName,
                size: asset.size,
                mimeType: asset.mimeType,
                storageProvider: asset.storageProvider || 'gridfs',
            },
        });
    } catch (err) {
        if (reservedQuota > 0) {
            await releaseUserQuota(req.user.userId, reservedQuota).catch(() => {});
        }
        if (req.file?.filename) {
            await deleteGridFSFile(req.file.filename).catch(() => {});
        }
        console.error('Upload error:', err);
        res.status(500).json({ message: err.message || 'Upload failed' });
    }
});

const cacheMiddleware = require('../middleware/cacheMiddleware');
const { invalidateSet, trackKeyInSet } = require('../utils/redisCache');

// GET /api/images?folderId=  (null/missing = root)
router.get('/', authMiddleware, workspaceAuth('Viewer'), cacheMiddleware(300, (req) => {
    const folderId = req.query.folderId && req.query.folderId !== 'null' ? req.query.folderId : 'root';
    const workspaceId = req.query.workspaceId && req.query.workspaceId !== 'null' ? req.query.workspaceId : null;
    const scope = workspaceId || req.user.userId;
    const searchQuery = req.query.search || '';
    const type = req.query.type || '';
    const location = req.query.location || '';
    const dateModified = req.query.dateModified || '';
    const favouriteIds = req.query.favouriteIds || '';
    const contentQuery = req.query.contentQuery || '';
    const recent = req.query.recent === 'true' ? 'true' : 'false';

    const key = `cache:images:${scope}:${folderId}:${searchQuery}:${type}:${location}:${dateModified}:${favouriteIds}:${contentQuery}:${recent}`;
    trackKeyInSet(`keys:images:${scope}`, key, 300);
    return key;
}), async (req, res) => {
    try {
        const folderId = req.query.folderId;
        const workspaceId = req.query.workspaceId;
        
        const filter = {
            isTrashed: { $ne: true }
        };

        const searchQuery = req.query.search;
        const type = req.query.type;
        const location = req.query.location;
        const dateModified = req.query.dateModified;
        const favouriteIds = req.query.favouriteIds;
        const contentQuery = req.query.contentQuery;
        const normalizedLocation = location === 'Trash' ? 'In bin' : location;

        if (type === 'Folders') {
            return res.json({ images: [] });
        }

        if (normalizedLocation === 'In bin') {
            filter.isTrashed = true;
        } else if (normalizedLocation === 'Favourites' && favouriteIds) {
            filter._id = { $in: favouriteIds.split(',') };
        }

        if (type && type !== 'Any' && type !== 'Folders') {
            const typeMap = {
                'Images': 'image',
                'Videos': 'video',
                'Audio': 'audio',
                'Documents': 'document',
                'Code': 'code',
                'Binaries': 'binary'
            };
            if (typeMap[type]) filter.type = typeMap[type];
        }

        if (dateModified && dateModified !== 'Any time') {
            const now = new Date();
            let startDate = new Date();
            if (dateModified === 'Today') startDate.setHours(0,0,0,0);
            else if (dateModified === 'Last 7 days') startDate.setDate(now.getDate() - 7);
            else if (dateModified === 'Last 30 days') startDate.setDate(now.getDate() - 30);
            else if (dateModified === 'This year') startDate = new Date(now.getFullYear(), 0, 1);
            filter.updatedAt = { $gte: startDate };
        }

        const recent = req.query.recent === 'true';
        
        if (recent) {
            filter.lastAccessedAt = { $exists: true, $ne: null };
        }

        const isAdvancedSearch = recent || (searchQuery) || (type && type !== 'Any') || (normalizedLocation && normalizedLocation !== 'Anywhere') || (dateModified && dateModified !== 'Any time') || contentQuery;

        if (isAdvancedSearch) {
            if (searchQuery) {
                filter.originalName = { $regex: escapeRegex(searchQuery), $options: 'i' };
            }
        } else {
            filter.folderId = folderId === undefined || folderId === 'null' || folderId === '' ? null : folderId;
        }
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }
        
        let query = Asset.find(filter).select(contentQuery?.trim() ? '' : '-searchText').sort(recent ? { lastAccessedAt: -1 } : { createdAt: -1 }).lean();
        if (recent) {
            query = query.limit(100);
        }
        
        let assets = await query.exec();

        if (contentQuery?.trim()) {
            const needle = contentQuery.trim();
            const CONCURRENCY = 5;
            const matchedAssets = [];
            for (let i = 0; i < assets.length; i += CONCURRENCY) {
                const batch = assets.slice(i, i + CONCURRENCY);
                const batchResults = await Promise.all(
                    batch.map(async (asset) => ((await assetContainsText(asset, needle)) ? asset : null))
                );
                matchedAssets.push(...batchResults.filter(Boolean));
            }
            assets = matchedAssets;
        }

        res.json({ images: assets }); // Keeping 'images' key for frontend compatibility
    } catch (err) {
        console.error('List assets error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/:id/access
router.post('/:id/access', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findByIdAndUpdate(
            req.params.id,
            { $set: { lastAccessedAt: Date.now() } },
            { returnDocument: 'after' }
        ).lean();
        if (!asset) {
            return res.status(404).json({ message: 'Asset not found' });
        }

        const { invalidateSet } = require('../utils/redisCache');
        const scope = asset.workspaceId || asset.userId;
        invalidateSet(`keys:images:${scope}`);

        res.json({ success: true });
    } catch (err) {
        console.error('Access tracking error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/images/all — Fetch all assets for analytics (includes files in ALL folders)
router.get('/all', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const workspaceId = req.query.workspaceId;
        const filter = { isTrashed: { $ne: true } };
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            // Use $in: [null] to match both null AND missing workspaceId fields
            filter.workspaceId = { $in: [null] };
        }
        // NOTE: No folderId filter — this returns ALL files in ALL folders
        const assets = await Asset.find(filter)
            .populate('folderId', 'name')   // include folder name for display
            .sort({ views: -1, createdAt: -1 }).lean();
        res.json({ images: assets });
    } catch (err) {
        console.error('Fetch all assets error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/track-view/:id — Legacy no-op; analytics is tracked on successful asset delivery
router.post('/track-view/:id', async (req, res) => {
    res.json({ ok: true });
});

// GET /api/images/asset/:id — Fetch public metadata for the standalone viewer
router.get('/asset/:id', async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id).lean();
        if (!asset || asset.isTrashed) return res.status(404).json({ message: 'Asset not found' });
        res.json({ image: asset });
    } catch (err) {
        console.error('Fetch asset error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/images/:id — Rename asset
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const { originalName } = req.body;
        if (!originalName || !originalName.trim()) {
            return res.status(400).json({ message: 'Asset name is required' });
        }

        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        asset.originalName = originalName.trim();
        await asset.save();

        res.json({ message: 'Asset renamed', image: asset });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit('ASSET_UPDATED', asset);
    } catch (err) {
        console.error('Rename asset error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PUT /api/images/:id/replace — Replace asset file while preserving cdnUrl
router.put('/:id/replace', authMiddleware, assetUploadMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        const updatedAsset = await replaceAssetContent({
            asset,
            file: req.file,
            actorUser: req.user,
            requestedOriginalName: req.body?.originalName,
            req,
        });

        res.json({
            message: 'Asset updated successfully',
            image: updatedAsset,
        });
    } catch (err) {
        await cleanupUploadedGridFS(req.file);
        console.error('Replace asset error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Replace failed' });
    }
});

// GET /api/images/:id/versions — List archived revision history
router.get('/:id/versions', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id).lean();
        if (!asset) return res.status(404).json({ message: 'Asset not found' });

        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId).lean();
            const member = workspace?.members?.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy.Viewer) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const versions = await AssetVersion.find({ assetId: asset._id })
            .sort({ versionNumber: -1 })
            .lean();
        res.json({ versions });
    } catch (err) {
        console.error('List asset versions error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/:id/versions/:versionId/restore — Roll back to an archived revision
router.post('/:id/versions/:versionId/restore', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        const updatedAsset = await restoreAssetVersion({
            asset,
            versionId: req.params.versionId,
            actorUser: req.user,
            req,
        });
        res.json({ message: 'Asset version restored', image: updatedAsset });
    } catch (err) {
        console.error('Restore version error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Failed to restore version' });
    }
});

// DELETE /api/images/:id/versions/:versionId — Permanently delete an archived revision
router.delete('/:id/versions/:versionId', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        const result = await deleteAssetVersion({
            asset,
            versionId: req.params.versionId,
            actorUser: req.user,
        });
        res.json({ message: 'Archived version deleted', ...result });
    } catch (err) {
        console.error('Delete version error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Failed to delete version' });
    }
});

// PATCH /api/images/:id/move — Move asset to another folder
router.patch('/:id/move', authMiddleware, async (req, res) => {
    try {
        const { folderId } = req.body;

        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        asset.folderId = folderId || null;
        await asset.save();

        res.json({ message: 'Asset moved', image: asset });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit('ASSET_UPDATED', asset);
    } catch (err) {
        console.error('Move asset error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/images/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Admin']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions to delete' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Soft delete item
        asset.isTrashed = true;
        asset.trashedAt = new Date();
        await asset.save();

        res.json({ message: 'Asset moved to trash' });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit('ASSET_DELETED', asset._id);
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});


// POST /api/images/copy-batch - Copy multiple assets efficiently
router.post('/copy-batch', authMiddleware, async (req, res) => {
    try {
        const { assetIds, folderId, workspaceId } = req.body;
        if (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0) {
            return res.status(400).json({ message: 'No assets provided' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (workspaceId) {
            const targetWorkspace = await Workspace.findById(workspaceId);
            const targetMember = targetWorkspace?.members.find(m => m.userId === req.user.userId);
            if (!targetMember || roleHierarchy[targetMember.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        }

        const crypto = require('crypto');
        
        let totalSizeToAdd = 0;
        const validAssets = [];

        const fetchedAssets = await Asset.find({ _id: { $in: assetIds } }).lean();
        for (const originalAsset of fetchedAssets) {
            if (originalAsset.workspaceId) {
                const workspace = await Workspace.findById(originalAsset.workspaceId).lean();
                const member = workspace?.members?.find(m => m.userId === req.user.userId);
                if (!member || roleHierarchy[member.role] < roleHierarchy['Viewer']) continue;
            } else if (originalAsset.userId !== req.user.userId) {
                continue;
            }

            const origFolderStr = originalAsset.folderId ? originalAsset.folderId.toString() : null;
            const reqFolderStr = folderId ? folderId.toString() : null;
            const origWorkspaceStr = originalAsset.workspaceId ? originalAsset.workspaceId.toString() : null;
            const reqWorkspaceStr = workspaceId ? workspaceId.toString() : null;
            if (origFolderStr === reqFolderStr && origWorkspaceStr === reqWorkspaceStr) continue;

            validAssets.push(originalAsset);
            totalSizeToAdd += originalAsset.size || 0;
        }

        if (validAssets.length === 0) {
            return res.status(400).json({ message: 'No valid files to copy or files already exist in destination' });
        }

        if (user.usedBytes + totalSizeToAdd > user.quotaBytes) {
            return res.status(400).json({ message: 'Storage quota exceeded for batch copy' });
        }

        const copiedAssets = [];

        for (const originalAsset of validAssets) {
            const newFilename = crypto.randomBytes(16).toString('hex') + require('path').extname(originalAsset.originalName || '');
            
            const { provider: srcProvider, storageConfig: srcCfg } = await resolveAssetProvider(originalAsset);
            const { providerName: dstProviderName, provider: dstProvider, storageConfig: dstCfg } = await resolveUploadPolicy({
                userId: req.user.userId,
                workspaceId: workspaceId || null,
            });

            let baseName = originalAsset.originalName;
            const extMatch = baseName.match(/(\.[^.]+)$/);
            let ext = '';
            if (extMatch) {
                ext = extMatch[1];
                baseName = baseName.slice(0, -ext.length);
            }
            if (!baseName.endsWith(' - Copy')) {
                baseName += ' - Copy';
            }
            const copiedOriginalName = baseName + ext;

            let copyResult;
            if ((originalAsset.storageProvider || 'gridfs') === dstProviderName) {
                copyResult = await dstProvider.copyObject(originalAsset, newFilename, dstCfg, {
                    userId: req.user.userId,
                    workspaceId: workspaceId || null,
                    folderId: folderId || null,
                    originalName: copiedOriginalName,
                });
            } else {
                const srcStream = await srcProvider.getReadStream(originalAsset, null, srcCfg);
                copyResult = await dstProvider.putStream(
                    { userId: req.user.userId, workspaceId: workspaceId || null, folderId: folderId || null },
                    srcStream,
                    { filename: newFilename, originalName: copiedOriginalName, mimeType: originalAsset.mimeType },
                    dstCfg
                );
            }

            const baseCdn = getCdnBaseUrl();
            let cdnUrl = workspaceId ? `${baseCdn}/${workspaceId}/${newFilename}` : `${baseCdn}/${req.user.userId}/${newFilename}`;

            const newAsset = new Asset({
                filename: newFilename,
                originalName: copiedOriginalName,
                mimeType: originalAsset.mimeType,
                size: originalAsset.size,
                type: originalAsset.type,
                userId: req.user.userId,
                workspaceId: workspaceId || null,
                folderId: folderId || null,
                cdnUrl: cdnUrl,
                storageProvider: copyResult.storageProvider || dstProviderName,
                storageKey: copyResult.storageKey || newFilename,
                storageMeta: copyResult.providerMeta || {},
                checksum: originalAsset.checksum || null,
            });

            await newAsset.save();
            copiedAssets.push(newAsset);
        }

        const { updateUserUsage } = require('../utils/quotaHelper');
        await updateUserUsage(req.user.userId, totalSizeToAdd, 'add');

        const { invalidateSet } = require('../utils/redisCache');
        const room = workspaceId ? workspaceId.toString() : req.user.userId.toString();
        await invalidateSet(`keys:images:${room}`);

        const io = req.app.get('io');
        if (io) {
            copiedAssets.forEach(asset => {
                io.to(room).emit('ASSET_ADDED', asset);
            });
        }

        res.json({ message: 'Batch copy successful', images: copiedAssets });
    } catch (err) {
        console.error('Batch copy error:', err);
        res.status(500).json({ message: 'Server error during batch copy' });
    }
});

// POST /api/images/:id/copy - Copy an asset
router.post('/:id/copy', authMiddleware, async (req, res) => {
    try {
        const { folderId, workspaceId } = req.body;
        const crypto = require('crypto');

        const originalAsset = await Asset.findOne({ _id: req.params.id });
        if (!originalAsset) return res.status(404).json({ message: 'Asset not found' });
        
        if (originalAsset.workspaceId) {
            const workspace = await Workspace.findById(originalAsset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Viewer']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (originalAsset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (user.usedBytes + originalAsset.size > user.quotaBytes) {
             return res.status(400).json({ message: 'Storage limit exceeded' });
        }

        const newFilename = crypto.randomBytes(16).toString('hex') + require('path').extname(originalAsset.originalName || '');
        
        const { provider: srcProvider, storageConfig: srcCfg } = await resolveAssetProvider(originalAsset);
        const { providerName: dstProviderName, provider: dstProvider, storageConfig: dstCfg } = await resolveUploadPolicy({
            userId: req.user.userId,
            workspaceId: workspaceId || null,
        });

        let baseName = originalAsset.originalName;
        const extMatch = baseName.match(/(\.[^.]+)$/);
        let ext = '';
        if (extMatch) {
            ext = extMatch[1];
            baseName = baseName.slice(0, -ext.length);
        }
        if (!baseName.endsWith(' - Copy')) {
            baseName += ' - Copy';
        }
        const copiedOriginalName = baseName + ext;

        let copyResult;
        if ((originalAsset.storageProvider || 'gridfs') === dstProviderName) {
            copyResult = await dstProvider.copyObject(originalAsset, newFilename, dstCfg, {
                userId: req.user.userId,
                workspaceId: workspaceId || null,
                folderId: folderId || null,
                originalName: copiedOriginalName,
            });
        } else {
            const srcStream = await srcProvider.getReadStream(originalAsset, null, srcCfg);
            copyResult = await dstProvider.putStream(
                { userId: req.user.userId, workspaceId: workspaceId || null, folderId: folderId || null },
                srcStream,
                { filename: newFilename, originalName: copiedOriginalName, mimeType: originalAsset.mimeType },
                dstCfg
            );
        }

        const baseCdn = getCdnBaseUrl();
        let cdnUrl = workspaceId ? `${baseCdn}/${workspaceId}/${newFilename}` : `${baseCdn}/${req.user.userId}/${newFilename}`;

        const newAsset = new Asset({
            filename: newFilename,
            originalName: copiedOriginalName,
            mimeType: originalAsset.mimeType,
            size: originalAsset.size,
            type: originalAsset.type,
            userId: req.user.userId,
            workspaceId: workspaceId || null,
            folderId: folderId || null,
            cdnUrl: cdnUrl,
            storageProvider: copyResult.storageProvider || dstProviderName,
            storageKey: copyResult.storageKey || newFilename,
            storageMeta: copyResult.providerMeta || {},
            checksum: originalAsset.checksum || null,
        });

        await newAsset.save();

        const { updateUserUsage } = require('../utils/quotaHelper');
        await updateUserUsage(req.user.userId, originalAsset.size, 'add');

        const { invalidateSet } = require('../utils/redisCache');
        const room = newAsset.workspaceId ? newAsset.workspaceId.toString() : newAsset.userId.toString();
        await invalidateSet('keys:images:' + room);
        req.app.get('io')?.to(room).emit('ASSET_ADDED', newAsset);

        res.json({ message: 'Asset copied successfully', image: newAsset });
    } catch (err) {
        console.error('Copy error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
