const User = require('../models/User');

const DEFAULT_QUOTA_BYTES = 500 * 1024 * 1024;

async function invalidateUserCache(userId) {
    try {
        const { invalidateCached } = require('./redisCache');
        await invalidateCached(`cache:user:${userId}`);
    } catch {
        // Ignore Redis invalidation issues; fallback gracefully
    }
}

/**
 * Atomically check whether adding `deltaBytes` stays within quota and reserve it.
 * Returns { ok: true, reserved, user } or { ok: false, exceeded|notFound }.
 */
async function reserveUserQuota(userId, deltaBytes) {
    if (!userId || !Number.isFinite(deltaBytes) || deltaBytes <= 0) {
        return { ok: true, reserved: 0 };
    }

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
        {
            returnDocument: 'after',
            runValidators: false,
        }
    );

    if (!updated) {
        const existing = await User.findOne({ userId }, { userId: 1 }).lean();
        if (!existing) {
            return { ok: false, notFound: true };
        }
        return { ok: false, exceeded: true };
    }

    await invalidateUserCache(userId);
    return { ok: true, reserved: deltaBytes, user: updated };
}

/**
 * Safely release previously reserved or freed bytes without letting usedBytes go negative.
 */
async function releaseUserQuota(userId, bytes) {
    if (!userId || !Number.isFinite(bytes) || bytes <= 0) return null;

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
    );

    if (updated) {
        await invalidateUserCache(userId);
    }
    return updated;
}

/**
 * Lightweight read-only quota headroom check used before streaming upload bytes.
 */
async function checkQuotaHeadroom(userId, incomingBytes) {
    if (!userId || !Number.isFinite(incomingBytes) || incomingBytes <= 0) {
        return { ok: true };
    }

    const user = await User.findOne({ userId }, { usedBytes: 1, quotaBytes: 1 }).lean();
    if (!user) return { ok: true };

    const used = user.usedBytes || 0;
    const quota = user.quotaBytes || DEFAULT_QUOTA_BYTES;
    if (used + incomingBytes > quota) {
        return { ok: false, usedBytes: used, quotaBytes: quota, remainingBytes: Math.max(0, quota - used) };
    }
    return { ok: true, usedBytes: used, quotaBytes: quota, remainingBytes: Math.max(0, quota - used) };
}

/**
 * Update user storage quota
 * @param {string} userId - The user's UUID (from session/token)
 * @param {number} bytes - Number of bytes to add/subtract
 * @param {string} action - 'add' or 'subtract'
 * @returns {Promise<Object>} Updated user document
 */
async function updateUserUsage(userId, bytes, action = 'add') {
    try {
        if (!userId || !bytes || bytes <= 0) {
            console.warn('Invalid parameters for updateUserUsage:', { userId, bytes, action });
            return null;
        }

        if (action === 'subtract') {
            const result = await releaseUserQuota(userId, bytes);
            if (result) {
                console.log(`✓ Quota updated for user ${userId}: subtracted ${bytes} bytes (Total: ${result.usedBytes} bytes)`);
            }
            return result;
        }

        const result = await User.findOneAndUpdate(
            { userId: userId },
            { $inc: { usedBytes: bytes } },
            {
                returnDocument: 'after',
                runValidators: false,
            }
        );

        if (!result) {
            console.warn(`⚠️  User not found with userId: ${userId}`);
            return null;
        }

        await invalidateUserCache(userId);
        console.log(`✓ Quota updated for user ${userId}: added ${bytes} bytes (Total: ${result.usedBytes} bytes)`);
        return result;
    } catch (err) {
        console.error(`✗ Failed to update quota for user ${userId}:`, err.message);
        throw err;
    }
}

module.exports = {
    updateUserUsage,
    reserveUserQuota,
    releaseUserQuota,
    checkQuotaHeadroom,
    DEFAULT_QUOTA_BYTES,
};
