const fs = require('fs');
const path = require('path');
const Folder = require('../models/Folder');
const Image = require('../models/Image');
const { resolveSafePath } = require('./fileSecurity');
const { releaseUserQuota } = require('./quotaHelper');
const { invalidateTransformCache } = require('./imageTransform');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

async function unlinkSafe(filePath) {
    if (filePath && fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
    }
}

/**
 * Permanently delete a single image from disk (plus any archived versions) and DB, returning bytes freed.
 */
async function hardDeleteImageDoc(image) {
    if (!image) return 0;
    let freedBytes = image.size || 0;

    try {
        const filePath = resolveSafePath(UPLOADS_ROOT, String(image.userId), String(image.filename));
        await unlinkSafe(filePath);
    } catch {
        // Ignore invalid legacy path
    }
    await invalidateTransformCache(UPLOADS_ROOT, image.userId, image.filename);

    try {
        const AssetVersion = require('../models/AssetVersion');
        const versions = await AssetVersion.find({ assetId: image._id });
        for (const ver of versions) {
            freedBytes += ver.size || 0;
            try {
                const verPath = resolveSafePath(UPLOADS_ROOT, String(image.userId), '.versions', String(ver.filename));
                await unlinkSafe(verPath);
            } catch {
                // Ignore invalid path
            }
        }
        await AssetVersion.deleteMany({ assetId: image._id });
    } catch {
        // AssetVersion model may not be loaded yet
    }

    await Image.deleteOne({ _id: image._id });
    return freedBytes;
}

/**
 * Permanently delete a folder and all its descendant folders + images from disk and DB.
 */
async function hardDeleteFolderCascade(folderId, userId) {
    let freedBytes = 0;
    const childFolders = await Folder.find({ parentId: folderId, userId }).select('_id');
    for (const child of childFolders) {
        freedBytes += await hardDeleteFolderCascade(child._id, userId);
    }

    const images = await Image.find({ folderId, userId });
    for (const img of images) {
        freedBytes += await hardDeleteImageDoc(img);
    }

    await Folder.deleteOne({ _id: folderId });
    return freedBytes;
}

/**
 * Soft-trash a folder and all its descendant folders and images.
 */
async function softTrashFolderCascade(folderId, userId, trashedAt = new Date()) {
    const childFolders = await Folder.find({ parentId: folderId, userId, isTrashed: { $ne: true } }).select('_id');
    for (const child of childFolders) {
        await softTrashFolderCascade(child._id, userId, trashedAt);
    }

    await Image.updateMany(
        { folderId, userId, isTrashed: { $ne: true } },
        { $set: { isTrashed: true, trashedAt } }
    );
    await Folder.updateOne(
        { _id: folderId, userId },
        { $set: { isTrashed: true, trashedAt } }
    );
}

/**
 * Restore a folder and all its trashed descendants.
 */
async function restoreFolderCascade(folderId, userId) {
    const childFolders = await Folder.find({ parentId: folderId, userId, isTrashed: true }).select('_id');
    for (const child of childFolders) {
        await restoreFolderCascade(child._id, userId);
    }

    await Image.updateMany(
        { folderId, userId, isTrashed: true },
        { $set: { isTrashed: false, trashedAt: null } }
    );
    await Folder.updateOne(
        { _id: folderId, userId },
        { $set: { isTrashed: false, trashedAt: null } }
    );
}

async function releaseQuotaSafely(userId, freedBytes) {
    if (freedBytes > 0) {
        return releaseUserQuota(userId, freedBytes);
    }
    return null;
}

module.exports = {
    hardDeleteImageDoc,
    hardDeleteFolderCascade,
    softTrashFolderCascade,
    restoreFolderCascade,
    releaseQuotaSafely,
};
