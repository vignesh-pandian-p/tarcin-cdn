const Asset = require('../models/Asset');

const EVENT_TTL_MS = 5 * 60 * 1000;
const seenEvents = new Map();

function rememberEvent(eventId) {
    if (!eventId) return false;

    const now = Date.now();
    for (const [key, expiresAt] of seenEvents) {
        if (expiresAt <= now) seenEvents.delete(key);
    }

    if (seenEvents.has(eventId)) return true;
    seenEvents.set(eventId, now + EVENT_TTL_MS);
    return false;
}

function emitAssetViewed(app, asset) {
    const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
    app?.get('io')?.to(room).emit('ASSET_VIEWED', { _id: asset._id, views: asset.views });
}

async function trackAssetView({ app, assetId, userId, filename, eventId }) {
    if (rememberEvent(eventId)) return null;

    const filter = assetId
        ? { _id: assetId, isTrashed: { $ne: true } }
        : { userId, filename, isTrashed: { $ne: true } };

    const asset = await Asset.findOneAndUpdate(
        filter,
        { $inc: { views: 1 }, $set: { lastAccessedAt: new Date() } },
        { new: true }
    );

    if (asset) emitAssetViewed(app, asset);
    return asset;
}

function trackAssetViewAfterSuccessfulResponse(res, options) {
    res.once('finish', () => {
        if ((res.statusCode >= 200 && res.statusCode < 400) || res.statusCode === 304) {
            trackAssetView(options).catch(err => console.error('[Analytics] View tracking error:', err));
        }
    });
}

module.exports = {
    trackAssetView,
    trackAssetViewAfterSuccessfulResponse,
};
