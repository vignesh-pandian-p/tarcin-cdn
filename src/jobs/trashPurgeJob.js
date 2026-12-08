const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const AssetVersion = require('../models/AssetVersion');
const { resolveAssetProvider } = require('../storage');
const { releaseUserQuota } = require('../utils/quotaHelper');
const { redisClient, isRedisConnected, invalidateCached, invalidateSet } = require('../utils/redisCache');

const DEFAULT_RETENTION_DAYS = Number(process.env.TRASH_RETENTION_DAYS || 30);

async function acquireLock(key = 'job:trash_purge:lock', ttlSeconds = 300) {
    if (!isRedisConnected() || !redisClient) return true;
    try {
        const res = await redisClient.set(key, '1', 'EX', ttlSeconds, 'NX');
        return res === 'OK';
    } catch {
        return true;
    }
}

/**
 * Permanently purge trashed assets & folders older than `retentionDays`.
 */
async function runTrashPurge({ retentionDays = DEFAULT_RETENTION_DAYS, batchLimit = 100 } = {}) {
    const acquired = await acquireLock();
    if (!acquired) {
        return { skipped: true, purgedAssets: 0, purgedFolders: 0 };
    }

    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    let purgedAssets = 0;
    let purgedFolders = 0;

    while (true) {
        const expiredAssets = await Asset.find({
            isTrashed: true,
            trashedAt: { $ne: null, $lte: cutoff },
        })
            .limit(batchLimit)
            .lean();

        if (expiredAssets.length === 0) break;

        const quotaByUser = {};
        const cacheKeys = [];
        const rooms = new Set();

        for (const asset of expiredAssets) {
            const { provider, storageConfig } = await resolveAssetProvider(asset);
            await provider.deleteObject(asset, storageConfig).catch(() => {});

            const versions = await AssetVersion.find({ assetId: asset._id }).lean();
            for (const ver of versions) {
                const { provider: vProv, storageConfig: vCfg } = await resolveAssetProvider(ver);
                await vProv.deleteObject(ver, vCfg).catch(() => {});
                if (ver.size > 0 && ver.userId) {
                    quotaByUser[ver.userId] = (quotaByUser[ver.userId] || 0) + ver.size;
                }
            }
            if (versions.length > 0) {
                await AssetVersion.deleteMany({ assetId: asset._id });
            }

            if (asset.size > 0 && asset.userId) {
                quotaByUser[asset.userId] = (quotaByUser[asset.userId] || 0) + asset.size;
            }
            cacheKeys.push(
                `cache:asset_meta:${asset.userId}:${asset.filename}`,
                `cache:asset_data:${asset.userId}:${asset.filename}`,
                `cache:asset_thumb:${asset.userId}:${asset.filename}`
            );
            rooms.add(asset.workspaceId ? asset.workspaceId.toString() : String(asset.userId));
        }

        const assetIds = expiredAssets.map(a => a._id);
        await Asset.deleteMany({ _id: { $in: assetIds } });
        purgedAssets += expiredAssets.length;

        await Promise.all([
            ...Object.entries(quotaByUser).map(([uid, bytes]) => releaseUserQuota(uid, bytes)),
            invalidateCached(cacheKeys),
            ...Array.from(rooms).map(r => invalidateSet(`keys:images:${r}`)),
        ]);

        if (expiredAssets.length < batchLimit) break;
    }

    const folderRes = await Folder.deleteMany({
        isTrashed: true,
        trashedAt: { $ne: null, $lte: cutoff },
    });
    purgedFolders = folderRes.deletedCount || 0;

    return { skipped: false, purgedAssets, purgedFolders, cutoff };
}

function startTrashPurgeScheduler(intervalMs = 60 * 60 * 1000) {
    const timer = setInterval(() => {
        runTrashPurge().catch((err) => {
            console.warn('[trashPurgeJob] scheduled run error:', err.message);
        });
    }, intervalMs);
    if (typeof timer.unref === 'function') timer.unref();
    return timer;
}

module.exports = {
    runTrashPurge,
    startTrashPurgeScheduler,
    DEFAULT_RETENTION_DAYS,
};
