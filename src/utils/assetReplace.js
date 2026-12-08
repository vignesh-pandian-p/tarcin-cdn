const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');

const Asset = require('../models/Asset');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const gridfsStorage = require('./gridfsStorage');
const { deleteGridFSFile } = require('./gridfsHelper');
const { updateUserUsage } = require('./quotaHelper');
const { invalidateCached, invalidateSet } = require('./redisCache');
const { logAction } = require('./logger');

const ROLE_HIERARCHY = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };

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
    storage: gridfsStorage,
    fileFilter,
    limits: { fileSize: 100 * 1024 * 1024 },
});

function assetUploadMiddleware(req, res, next) {
    upload.single('asset')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'File too large. Maximum size is 100 MB.' });
            }
            return res.status(400).json({ message: err.message || 'Upload error' });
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

async function cleanupUploadedGridFS(file) {
    if (!file) return;
    if (file.gridFsId && mongoose.connection.db) {
        try {
            const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
            await bucket.delete(file.gridFsId);
            return;
        } catch {
            // Fall through to filename cleanup
        }
    }
    if (file.filename) {
        await deleteGridFSFile(file.filename);
    }
}

async function invalidateAssetCaches(asset) {
    const keys = [
        `cache:asset_meta:${asset.userId}:${asset.filename}`,
        `cache:asset_data:${asset.userId}:${asset.filename}`,
        `cache:convert:pdf:${asset._id}`,
    ];

    if (asset.workspaceId) {
        const wsId = asset.workspaceId.toString();
        keys.push(
            `cache:asset_meta:${wsId}:${asset.filename}`,
            `cache:asset_data:${wsId}:${asset.filename}`,
        );
    }

    const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
    await Promise.all([
        invalidateCached(keys),
        invalidateSet(`keys:images:${room}`),
    ]);
}

/**
 * Replaces the underlying binary file of an existing Asset while preserving
 * its `_id`, `userId`, `filename`, and `cdnUrl`.
 */
async function replaceAssetContent({ asset, file, actorUser, requestedOriginalName, req }) {
    if (!file) {
        throw createHttpError(400, 'No file provided');
    }

    if (!asset) {
        throw createHttpError(404, 'Asset not found');
    }

    if (asset.isTrashed) {
        throw createHttpError(410, 'Cannot update an asset that is in trash. Restore it first.');
    }

    if (asset.workspaceId) {
        const workspace = await Workspace.findById(asset.workspaceId);
        const member = workspace?.members.find((m) => m.userId === actorUser.userId);
        if (!member || ROLE_HIERARCHY[member.role] < ROLE_HIERARCHY.Member) {
            throw createHttpError(403, 'Insufficient workspace permissions');
        }
    } else if (asset.userId !== actorUser.userId) {
        throw createHttpError(403, 'Forbidden');
    }

    const trimmedRequestedName = typeof requestedOriginalName === 'string' ? requestedOriginalName.trim() : '';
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

    const ownerUser = await User.findOne({ userId: asset.userId });
    if (ownerUser && sizeDelta > 0 && ownerUser.usedBytes + sizeDelta > ownerUser.quotaBytes) {
        throw createHttpError(400, 'Storage limit exceeded');
    }

    const db = mongoose.connection.db;
    const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'assets' });
    const oldFiles = await bucket.find({
        filename: asset.filename,
        _id: { $ne: file.gridFsId },
    }).toArray();

    // Rename the newly uploaded GridFS file to the existing asset.filename
    // so cdnUrl and all /cdn/:userId/:filename links remain constant.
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

    for (const oldFile of oldFiles) {
        try {
            await bucket.delete(oldFile._id);
        } catch (delErr) {
            console.warn(`[GridFS] Failed to delete replaced file ${oldFile._id}:`, delErr.message);
        }
    }

    const previousName = asset.originalName;
    asset.originalName = nextOriginalName;
    asset.mimeType = file.mimetype;
    asset.size = file.size;
    asset.type = nextType;
    await asset.save();

    if (sizeDelta > 0) {
        await updateUserUsage(asset.userId, sizeDelta, 'add');
    } else if (sizeDelta < 0) {
        await updateUserUsage(asset.userId, Math.abs(sizeDelta), 'subtract');
    }

    await invalidateAssetCaches(asset);

    await logAction(
        actorUser,
        'Asset Updated',
        `Replaced "${previousName}" (${oldSize} B) with "${nextOriginalName}" (${file.size} B) keeping ${asset.cdnUrl}`,
        req
    );

    const io = req?.app?.get('io');
    if (io) {
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_UPDATED', asset);
    }

    return asset;
}

module.exports = {
    assetUploadMiddleware,
    detectAssetType,
    cleanupUploadedGridFS,
    invalidateAssetCaches,
    replaceAssetContent,
};
