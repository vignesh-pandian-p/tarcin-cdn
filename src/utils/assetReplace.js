const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');

const Asset = require('../models/Asset');
const AssetVersion = require('../models/AssetVersion');
const Workspace = require('../models/Workspace');
const policyStorage = require('../storage/MulterPolicyStorage');
const { getProviderInstance, getStorageConfig, resolveAssetProvider } = require('../storage');
const { reserveUserQuota, releaseUserQuota, checkQuotaHeadroom } = require('./quotaHelper');
const { invalidateCached, invalidateSet } = require('./redisCache');
const { dispatchWebhookEvent } = require('./webhookDispatcher');
const { indexAssetSearchTextAsync } = require('./textIndexer');
const { logAction } = require('./logger');

const ROLE_HIERARCHY = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };
const MAX_ASSET_VERSIONS = Math.max(0, Number(process.env.MAX_ASSET_VERSIONS ?? 3));

const ALLOWED_EXTS = new Set([
    '.exe', '.msi', '.dmg', '.apk', '.deb', '.rpm', '.sh', '.bin', '.iso', '.dll', '.img', '.appimage',
    '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.c', '.cpp', '.cs', '.go', '.rb', '.php',
    '.swift', '.kt', '.rs', '.r', '.m', '.h', '.hpp', '.lua', '.pl', '.scala', '.sql',
    '.yml', '.yaml', '.toml', '.ini', '.cfg', '.env', '.dockerfile', '.makefile',
]);

const CODE_EXTS = new Set([
    '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.c', '.cpp', '.cs', '.go',
    '.rb', '.php', '.swift', '.kt', '.rs', '.r', '.m', '.h', '.hpp', '.lua',
    '.pl', '.scala', '.sql', '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat',
    '.cmd', '.yml', '.yaml', '.toml', '.ini', '.cfg', '.env', '.dockerfile',
    '.makefile', '.gradle', '.cmake', '.tf', '.hcl', '.dart', '.vue', '.svelte',
]);

const BINARY_EXTS = new Set([
    '.exe', '.msi', '.dmg', '.apk', '.deb', '.rpm', '.bin', '.iso', '.dll',
    '.img', '.appimage', '.elf', '.so', '.dylib',
]);

const BINARY_MIMES = new Set([
    'application/x-msdownload',
    'application/x-msdos-program',
    'application/octet-stream',
    'application/vnd.microsoft.portable-executable',
    'application/x-msi',
    'application/x-debian-package',
    'application/x-rpm',
    'application/x-apple-diskimage',
    'application/vnd.android.package-archive',
    'application/x-executable',
    'application/x-elf',
    'application/x-iso9660-image',
]);

function fileFilter(req, file, cb) {
    if (
        file.mimetype.startsWith('image/') ||
        file.mimetype.startsWith('video/') ||
        file.mimetype.startsWith('audio/') ||
        file.mimetype.startsWith('application/') ||
        file.mimetype.startsWith('text/') ||
        file.mimetype.startsWith('font/')
    ) {
        return cb(null, true);
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_EXTS.has(ext)) {
        return cb(null, true);
    }

    return cb(new Error('File type not allowed'), false);
}

const upload = multer({
    storage: policyStorage,
    fileFilter,
    limits: { fileSize: 100 * 1024 * 1024 },
});

function assetUploadMiddleware(req, res, next) {
    upload.single('asset')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'File too large. Maximum size is 100 MB.' });
            }
            return res.status(err.status || 400).json({ message: err.message || 'Upload error' });
        }
        next();
    });
}

function detectAssetType(mimeType = '', originalname = '') {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';

    const ext = path.extname(originalname || '').toLowerCase();
    if (CODE_EXTS.has(ext)) return 'code';
    if (BINARY_MIMES.has(mimeType) || BINARY_EXTS.has(ext)) return 'binary';
    return 'document';
}

function createHttpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

async function assertAssetWritePermission(asset, actorUser) {
    if (!asset) throw createHttpError(404, 'Asset not found');
    if (asset.workspaceId) {
        const workspace = await Workspace.findById(asset.workspaceId);
        const member = workspace?.members.find((m) => m.userId === actorUser.userId);
        if (!member || ROLE_HIERARCHY[member.role] < ROLE_HIERARCHY.Member) {
            throw createHttpError(403, 'Insufficient workspace permissions');
        }
    } else if (asset.userId !== actorUser.userId) {
        throw createHttpError(403, 'Forbidden');
    }
}

async function cleanupUploadedGridFS(file) {
    if (!file) return;
    const providerName = file.storageProvider || 'gridfs';
    if (providerName === 'gridfs' && file.gridFsId && mongoose.connection.db) {
        try {
            const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
            await bucket.delete(file.gridFsId);
            return;
        } catch {
            // Fall through to storageKey/filename cleanup
        }
    }
    try {
        const provider = getProviderInstance(providerName);
        const cfg = providerName === 'gridfs' ? null : await getStorageConfig();
        await provider.deleteObject(file, cfg);
    } catch (err) {
        console.warn(`[storage] Failed cleanup on ${providerName}:`, err.message);
    }
}

async function invalidateAssetCaches(asset) {
    const keys = [
        `cache:asset_meta:${asset.userId}:${asset.filename}`,
        `cache:asset_data:${asset.userId}:${asset.filename}`,
        `cache:asset_thumb:${asset.userId}:${asset.filename}`,
        `cache:convert:pdf:${asset._id}`,
    ];

    if (asset.workspaceId) {
        const wsId = asset.workspaceId.toString();
        keys.push(
            `cache:asset_meta:${wsId}:${asset.filename}`,
            `cache:asset_data:${wsId}:${asset.filename}`,
            `cache:asset_thumb:${wsId}:${asset.filename}`,
        );
    }

    const cdnMatch = /\/cdn\/([^/]+)\/([^/?#]+)/.exec(asset.cdnUrl || '');
    if (cdnMatch) {
        const [, urlScope, urlFilename] = cdnMatch;
        keys.push(
            `cache:asset_meta:${urlScope}:${urlFilename}`,
            `cache:asset_data:${urlScope}:${urlFilename}`,
            `cache:asset_thumb:${urlScope}:${urlFilename}`,
        );
    }

    const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
    await Promise.all([
        invalidateCached([...new Set(keys)]),
        invalidateSet(`keys:images:${room}`),
    ]);
}

async function pruneOldVersions(assetId, keepCount) {
    if (keepCount < 0) return 0;
    const versions = await AssetVersion.find({ assetId }).sort({ versionNumber: -1 }).lean();
    if (versions.length <= keepCount) return 0;

    const toRemove = versions.slice(keepCount);
    let freedBytes = 0;

    for (const ver of toRemove) {
        const { provider, storageConfig } = await resolveAssetProvider(ver);
        await provider.deleteObject(ver, storageConfig).catch(() => {});
        freedBytes += ver.size || 0;
    }

    await AssetVersion.deleteMany({ _id: { $in: toRemove.map(v => v._id) } });
    return freedBytes;
}

/**
 * Replaces the underlying binary file of an existing Asset while preserving
 * its `_id`, `userId`, `filename`, `views`, and `cdnUrl`, archiving up to
 * MAX_ASSET_VERSIONS previous revisions for one-click rollback.
 */
async function replaceAssetContent({ asset, file, actorUser, requestedOriginalName, req }) {
    if (!file) throw createHttpError(400, 'No file provided');
    await assertAssetWritePermission(asset, actorUser);

    if (asset.isTrashed) {
        throw createHttpError(410, 'Cannot update an asset that is in trash. Restore it first.');
    }

    const expectedExt = path.extname(asset.filename || asset.originalName || '').toLowerCase();
    const uploadedExt = path.extname(file.originalname || '').toLowerCase();

    if (expectedExt && uploadedExt !== expectedExt) {
        throw createHttpError(
            400,
            `Invalid file format. Only "${expectedExt}" files can replace this asset (received "${uploadedExt || 'no extension'}").`
        );
    }
    if (!expectedExt && uploadedExt) {
        throw createHttpError(
            400,
            `Invalid file format. This asset has no extension and cannot be replaced with a "${uploadedExt}" file.`
        );
    }

    const trimmedRequestedName = typeof requestedOriginalName === 'string' ? requestedOriginalName.trim() : '';
    if (trimmedRequestedName && expectedExt && !trimmedRequestedName.toLowerCase().endsWith(expectedExt)) {
        throw createHttpError(
            400,
            `Display file name must keep the "${expectedExt}" extension.`
        );
    }
    const nextOriginalName = trimmedRequestedName || asset.originalName;
    const nextType = detectAssetType(file.mimetype, nextOriginalName);

    if (nextType === 'document' && file.size > 100 * 1024 * 1024) {
        throw createHttpError(400, 'Document size exceeds 100MB limit');
    }

    if (nextOriginalName !== asset.originalName) {
        const duplicateFilter = {
            _id: { $ne: asset._id },
            originalName: nextOriginalName,
            folderId: asset.folderId || null,
            workspaceId: asset.workspaceId || null,
            isTrashed: { $ne: true },
        };
        if (!asset.workspaceId) {
            duplicateFilter.userId = asset.userId;
        }
        const existingAsset = await Asset.findOne(duplicateFilter);
        if (existingAsset) {
            throw createHttpError(400, 'File name already exists in this folder');
        }
    }

    const oldSize = asset.size || 0;
    const sizeDelta = file.size - oldSize;

    // Verify minimum quota headroom even without version archival
    if (sizeDelta > 0) {
        const minHeadroom = await checkQuotaHeadroom(asset.userId, sizeDelta);
        if (!minHeadroom.ok) {
            throw createHttpError(400, 'Storage limit exceeded');
        }
    }

    // Decide whether we can archive the previous revision within quota
    let shouldArchive = MAX_ASSET_VERSIONS > 0;
    if (shouldArchive && file.size > 0) {
        const archiveHeadroom = await checkQuotaHeadroom(asset.userId, file.size);
        if (!archiveHeadroom.ok) {
            shouldArchive = false;
        }
    }

    const chargeBytes = shouldArchive ? file.size : Math.max(0, sizeDelta);
    let reservedExtra = 0;

    if (chargeBytes > 0) {
        const quotaRes = await reserveUserQuota(asset.userId, chargeBytes);
        if (!quotaRes.ok && quotaRes.exceeded) {
            throw createHttpError(400, 'Storage limit exceeded');
        }
        reservedExtra = quotaRes.reserved || 0;
    }

    try {
        const prevProviderName = asset.storageProvider || 'gridfs';
        const prevStorageKey = asset.storageKey || asset.filename;
        const nextProviderName = file.storageProvider || 'gridfs';
        const latestVer = shouldArchive
            ? await AssetVersion.findOne({ assetId: asset._id }).sort({ versionNumber: -1 }).lean()
            : null;
        const nextVersionNum = (latestVer?.versionNumber || 0) + 1;

        let archivedKey = prevStorageKey;

        if (prevProviderName === 'gridfs' && nextProviderName === 'gridfs' && file.gridFsId) {
            const db = mongoose.connection.db;
            const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'assets' });
            const oldFiles = await bucket.find({
                filename: asset.filename,
                _id: { $ne: file.gridFsId },
            }).toArray();

            if (shouldArchive && oldFiles.length > 0) {
                archivedKey = `${asset.filename}__v${nextVersionNum}`;
                await bucket.rename(oldFiles[0]._id, archivedKey);
                for (let i = 1; i < oldFiles.length; i++) {
                    await bucket.delete(oldFiles[i]._id).catch(() => {});
                }
            } else {
                for (const oldFile of oldFiles) {
                    await bucket.delete(oldFile._id).catch(() => {});
                }
            }

            await bucket.rename(file.gridFsId, asset.filename);
            await db.collection('assets.files').updateOne(
                { _id: file.gridFsId },
                {
                    $set: {
                        'metadata.userId': asset.userId,
                        'metadata.originalName': nextOriginalName,
                        'metadata.mimetype': file.mimetype,
                    },
                }
            );

            asset.storageProvider = 'gridfs';
            asset.storageKey = asset.filename;
            asset.storageMeta = { bucketName: 'assets', gridFsId: file.gridFsId };
        } else {
            if (!shouldArchive && prevStorageKey && (prevProviderName !== nextProviderName || prevStorageKey !== file.storageKey)) {
                const { provider: prevProvider, storageConfig: prevCfg } = await resolveAssetProvider({
                    ...asset.toObject?.() || asset,
                    storageProvider: prevProviderName,
                    storageKey: prevStorageKey,
                });
                await prevProvider.deleteObject(
                    { storageKey: prevStorageKey, filename: asset.filename },
                    prevCfg
                ).catch(() => {});
            }

            asset.storageProvider = nextProviderName;
            asset.storageKey = file.storageKey || file.filename;
            asset.storageMeta = file.providerMeta || {};
        }

        if (shouldArchive && archivedKey) {
            await AssetVersion.create({
                assetId: asset._id,
                userId: asset.userId,
                versionNumber: nextVersionNum,
                originalName: asset.originalName,
                mimeType: asset.mimeType,
                size: oldSize,
                storageProvider: prevProviderName,
                storageKey: archivedKey,
                storageMeta: asset.storageMeta || {},
                checksum: asset.checksum || null,
                replacedBy: actorUser.userId,
                note: `Replaced with ${nextOriginalName}`,
            });

            const prunedBytes = await pruneOldVersions(asset._id, MAX_ASSET_VERSIONS);
            if (prunedBytes > 0) {
                await releaseUserQuota(asset.userId, prunedBytes).catch(() => {});
            }
        }

        const previousName = asset.originalName;
        asset.originalName = nextOriginalName;
        asset.mimeType = file.mimetype;
        asset.size = file.size;
        asset.type = nextType;
        if (file.checksum) asset.checksum = file.checksum;
        await asset.save();

        if (!shouldArchive && sizeDelta < 0) {
            await releaseUserQuota(asset.userId, Math.abs(sizeDelta));
        }

        indexAssetSearchTextAsync(asset);
        await invalidateAssetCaches(asset);

        await logAction(
            actorUser,
            'Asset Updated',
            `Replaced "${previousName}" (${oldSize} B) with "${nextOriginalName}" (${file.size} B) keeping ${asset.cdnUrl}`,
            req
        );

        dispatchWebhookEvent({
            event: 'asset.replaced',
            userId: asset.userId,
            workspaceId: asset.workspaceId || null,
            data: {
                assetId: asset._id,
                cdnUrl: asset.cdnUrl,
                previousName,
                originalName: asset.originalName,
                size: asset.size,
                mimeType: asset.mimeType,
            },
        });

        const io = req?.app?.get('io');
        if (io) {
            const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
            io.to(room).emit('ASSET_UPDATED', asset);
        }

        return asset;
    } catch (err) {
        if (reservedExtra > 0) {
            await releaseUserQuota(asset.userId, reservedExtra).catch(() => {});
        }
        throw err;
    }
}

/**
 * Restore an archived AssetVersion to become the live version while keeping cdnUrl constant.
 */
async function restoreAssetVersion({ asset, versionId, actorUser, req }) {
    await assertAssetWritePermission(asset, actorUser);
    if (asset.isTrashed) {
        throw createHttpError(410, 'Cannot restore versions while asset is in trash');
    }

    const version = await AssetVersion.findOne({ _id: versionId, assetId: asset._id });
    if (!version) throw createHttpError(404, 'Asset version not found');

    const prevProviderName = asset.storageProvider || 'gridfs';
    const prevStorageKey = asset.storageKey || asset.filename;
    const prevOriginalName = asset.originalName;
    const prevMimeType = asset.mimeType;
    const prevSize = asset.size || 0;
    const prevChecksum = asset.checksum || null;

    const latestVer = await AssetVersion.findOne({ assetId: asset._id }).sort({ versionNumber: -1 }).lean();
    const archiveVersionNum = (latestVer?.versionNumber || 0) + 1;

    if (prevProviderName === 'gridfs' && version.storageProvider === 'gridfs') {
        const db = mongoose.connection.db;
        const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'assets' });
        const [activeFiles, verFiles] = await Promise.all([
            bucket.find({ filename: asset.filename }).toArray(),
            bucket.find({ filename: version.storageKey }).toArray(),
        ]);
        if (!verFiles.length) throw createHttpError(404, 'Version file data not found in storage');

        const archiveKey = `${asset.filename}__v${archiveVersionNum}`;
        if (activeFiles.length > 0) {
            await bucket.rename(activeFiles[0]._id, archiveKey);
        }
        await bucket.rename(verFiles[0]._id, asset.filename);

        await AssetVersion.deleteOne({ _id: version._id });
        await AssetVersion.create({
            assetId: asset._id,
            userId: asset.userId,
            versionNumber: archiveVersionNum,
            originalName: prevOriginalName,
            mimeType: prevMimeType,
            size: prevSize,
            storageProvider: 'gridfs',
            storageKey: archiveKey,
            checksum: prevChecksum,
            replacedBy: actorUser.userId,
            note: `Snapshot before restoring v${version.versionNumber}`,
        });

        asset.storageProvider = 'gridfs';
        asset.storageKey = asset.filename;
        asset.storageMeta = { bucketName: 'assets', gridFsId: verFiles[0]._id };
    } else {
        await AssetVersion.deleteOne({ _id: version._id });
        await AssetVersion.create({
            assetId: asset._id,
            userId: asset.userId,
            versionNumber: archiveVersionNum,
            originalName: prevOriginalName,
            mimeType: prevMimeType,
            size: prevSize,
            storageProvider: prevProviderName,
            storageKey: prevStorageKey,
            storageMeta: asset.storageMeta || {},
            checksum: prevChecksum,
            replacedBy: actorUser.userId,
            note: `Snapshot before restoring v${version.versionNumber}`,
        });

        asset.storageProvider = version.storageProvider;
        asset.storageKey = version.storageKey;
        asset.storageMeta = version.storageMeta || {};
    }

    asset.originalName = version.originalName;
    asset.mimeType = version.mimeType;
    asset.size = version.size;
    asset.type = detectAssetType(version.mimeType, version.originalName);
    asset.checksum = version.checksum || null;
    await asset.save();

    await invalidateAssetCaches(asset);
    await logAction(
        actorUser,
        'Asset Version Restored',
        `Restored v${version.versionNumber} ("${version.originalName}") on ${asset.cdnUrl}`,
        req
    );

    const io = req?.app?.get('io');
    if (io) {
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_UPDATED', asset);
    }

    return asset;
}

async function deleteAssetVersion({ asset, versionId, actorUser }) {
    await assertAssetWritePermission(asset, actorUser);
    const version = await AssetVersion.findOne({ _id: versionId, assetId: asset._id });
    if (!version) throw createHttpError(404, 'Asset version not found');

    const { provider, storageConfig } = await resolveAssetProvider(version);
    await provider.deleteObject(version, storageConfig).catch(() => {});
    await AssetVersion.deleteOne({ _id: version._id });
    if (version.size > 0) {
        await releaseUserQuota(asset.userId, version.size).catch(() => {});
    }
    return { freedBytes: version.size || 0 };
}

module.exports = {
    assetUploadMiddleware,
    detectAssetType,
    cleanupUploadedGridFS,
    cleanupUploadedStorage: cleanupUploadedGridFS,
    invalidateAssetCaches,
    replaceAssetContent,
    restoreAssetVersion,
    deleteAssetVersion,
    MAX_ASSET_VERSIONS,
};
