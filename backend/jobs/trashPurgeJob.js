const Folder = require('../models/Folder');
const Image = require('../models/Image');
const { hardDeleteImageDoc, hardDeleteFolderCascade, releaseQuotaSafely } = require('../utils/trashHelper');

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * Permanently purge trashed folders and images older than 30 days.
 */
async function purgeExpiredTrash(retentionMs = THIRTY_DAYS_MS) {
    const cutoff = new Date(Date.now() - retentionMs);
    const freedByUser = new Map();

    const expiredFolders = await Folder.find({ isTrashed: true, trashedAt: { $lte: cutoff } })
        .select('_id userId parentId')
        .lean();
    const expiredFolderIds = new Set(expiredFolders.map((f) => String(f._id)));

    for (const folder of expiredFolders) {
        if (folder.parentId && expiredFolderIds.has(String(folder.parentId))) {
            continue;
        }
        const freed = await hardDeleteFolderCascade(folder._id, folder.userId);
        if (freed > 0) {
            freedByUser.set(folder.userId, (freedByUser.get(folder.userId) || 0) + freed);
        }
    }

    const expiredImages = await Image.find({ isTrashed: true, trashedAt: { $lte: cutoff } });
    for (const img of expiredImages) {
        const freed = await hardDeleteImageDoc(img);
        if (freed > 0) {
            freedByUser.set(img.userId, (freedByUser.get(img.userId) || 0) + freed);
        }
    }

    for (const [userId, bytes] of freedByUser.entries()) {
        await releaseQuotaSafely(userId, bytes).catch(() => {});
    }

    return freedByUser.size;
}

function startTrashPurgeScheduler() {
    const initialTimer = setTimeout(() => {
        purgeExpiredTrash().catch((err) => console.error('Trash purge error:', err));
    }, 15000);
    if (typeof initialTimer.unref === 'function') initialTimer.unref();

    const intervalTimer = setInterval(() => {
        purgeExpiredTrash().catch((err) => console.error('Trash purge error:', err));
    }, SIX_HOURS_MS);
    if (typeof intervalTimer.unref === 'function') intervalTimer.unref();

    return () => {
        clearTimeout(initialTimer);
        clearInterval(intervalTimer);
    };
}

module.exports = { purgeExpiredTrash, startTrashPurgeScheduler };
