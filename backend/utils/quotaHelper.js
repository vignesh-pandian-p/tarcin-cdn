const User = require('../models/User');
const Image = require('../models/Image');

const DEFAULT_QUOTA_BYTES = 500 * 1024 * 1024;

/**
 * Compute total bytes stored across Image (and optional AssetVersion) collections for a user.
 */
async function computeActualUserBytes(userId) {
    const [imgAgg] = await Image.aggregate([
        { $match: { userId } },
        { $group: { _id: null, total: { $sum: '$size' } } },
    ]);
    let total = imgAgg?.total || 0;

    try {
        const AssetVersion = require('../models/AssetVersion');
        const [verAgg] = await AssetVersion.aggregate([
            { $match: { userId } },
            { $group: { _id: null, total: { $sum: '$size' } } },
        ]);
        total += verAgg?.total || 0;
    } catch {
        // AssetVersion model may not exist yet
    }

    return total;
}

/**
 * Reconcile usedBytes from DB collections if user's usedBytes has not been initialized yet.
 */
async function ensureQuotaSynced(userId) {
    const user = await User.findOne({ userId }).select('usedBytes quotaBytes');
    if (!user) return null;

    if (!user.usedBytes || user.usedBytes === 0) {
        const actual = await computeActualUserBytes(userId);
        if (actual > 0) {
            user.usedBytes = actual;
            await user.save();
        }
    }

    return {
        usedBytes: user.usedBytes || 0,
        quotaBytes: user.quotaBytes || DEFAULT_QUOTA_BYTES,
    };
}

/**
 * Atomically check whether adding deltaBytes stays within quota and reserve it.
 */
async function reserveUserQuota(userId, deltaBytes) {
    if (!userId || !Number.isFinite(deltaBytes) || deltaBytes <= 0) {
        const quota = await ensureQuotaSynced(userId);
        return { ok: true, reserved: 0, ...(quota || { usedBytes: 0, quotaBytes: DEFAULT_QUOTA_BYTES }) };
    }

    await ensureQuotaSynced(userId);

    const updated = await User.findOneAndUpdate(
        {
            userId,
            $expr: {
                $lte: [
                    { $add: [{ $ifNull: ['$usedBytes', 0] }, deltaBytes] },
                    { $ifNull: ['$quotaBytes', DEFAULT_QUOTA_BYTES] },
                ],
            },
        },
        { $inc: { usedBytes: deltaBytes } },
        { returnDocument: 'after' }
    ).select('usedBytes quotaBytes');

    if (!updated) {
        const existing = await User.findOne({ userId }).select('usedBytes quotaBytes').lean();
        if (!existing) return { ok: false, notFound: true };
        return {
            ok: false,
            exceeded: true,
            usedBytes: existing.usedBytes || 0,
            quotaBytes: existing.quotaBytes || DEFAULT_QUOTA_BYTES,
        };
    }

    return {
        ok: true,
        reserved: deltaBytes,
        usedBytes: updated.usedBytes || 0,
        quotaBytes: updated.quotaBytes || DEFAULT_QUOTA_BYTES,
    };
}

/**
 * Safely release freed bytes without letting usedBytes drop below zero.
 */
async function releaseUserQuota(userId, bytes) {
    if (!userId || !Number.isFinite(bytes) || bytes <= 0) {
        return ensureQuotaSynced(userId);
    }

    const updated = await User.findOneAndUpdate(
        { userId },
        [
            {
                $set: {
                    usedBytes: {
                        $max: [0, { $subtract: [{ $ifNull: ['$usedBytes', 0] }, bytes] }],
                    },
                },
            },
        ],
        { returnDocument: 'after', updatePipeline: true }
    ).select('usedBytes quotaBytes');

    if (!updated) return null;
    return {
        usedBytes: updated.usedBytes || 0,
        quotaBytes: updated.quotaBytes || DEFAULT_QUOTA_BYTES,
    };
}

module.exports = {
    DEFAULT_QUOTA_BYTES,
    computeActualUserBytes,
    ensureQuotaSynced,
    reserveUserQuota,
    releaseUserQuota,
};
