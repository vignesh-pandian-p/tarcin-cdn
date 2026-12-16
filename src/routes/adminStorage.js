const express = require('express');
const jwt = require('jsonwebtoken');
const StorageConfig = require('../models/StorageConfig');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const Asset = require('../models/Asset');
const { encrypt } = require('../utils/cryptoUtils');
const { logAction } = require('../utils/logger');
const { invalidateCached } = require('../utils/redisCache');
const {
    getStorageConfig,
    invalidateStorageConfigCache,
    getProviderInstance,
    resolveAssetProvider,
    gdriveProvider,
    s3Provider,
} = require('../storage');

const router = express.Router();
const VALID_PROVIDERS = new Set(['gridfs', 's3', 'gdrive']);

async function getConfigSummary() {
    const [config, stats] = await Promise.all([
        getStorageConfig({ forceRefresh: true }),
        Asset.aggregate([
            { $match: { isTrashed: { $ne: true } } },
            {
                $group: {
                    _id: { $ifNull: ['$storageProvider', 'gridfs'] },
                    fileCount: { $sum: 1 },
                    totalBytes: { $sum: '$size' },
                },
            },
        ]),
    ]);

    const providerStats = {
        gridfs: { fileCount: 0, totalBytes: 0 },
        s3: { fileCount: 0, totalBytes: 0 },
        gdrive: { fileCount: 0, totalBytes: 0 },
    };
    for (const row of stats) {
        const key = VALID_PROVIDERS.has(row._id) ? row._id : 'gridfs';
        providerStats[key] = {
            fileCount: row.fileCount || 0,
            totalBytes: row.totalBytes || 0,
        };
    }

    return {
        config: config.toSafeObject(),
        stats: providerStats,
    };
}

// GET /api/admin/storage/config
router.get('/config', async (_req, res) => {
    try {
        const summary = await getConfigSummary();
        res.json(summary);
    } catch (err) {
        console.error('[admin/storage] get config error:', err);
        res.status(500).json({ message: 'Failed to load storage configuration' });
    }
});

// PATCH /api/admin/storage/config
router.patch('/config', async (req, res) => {
    try {
        const doc = await StorageConfig.findOneAndUpdate(
            { key: 'default' },
            { $setOnInsert: { key: 'default' } },
            { upsert: true, returnDocument: 'after' }
        );

        const { enabledProviders, defaultProvider, s3, gdrive } = req.body || {};

        if (enabledProviders && typeof enabledProviders === 'object') {
            doc.enabledProviders = {
                gridfs: enabledProviders.gridfs !== undefined ? Boolean(enabledProviders.gridfs) : doc.enabledProviders.gridfs,
                s3: enabledProviders.s3 !== undefined ? Boolean(enabledProviders.s3) : doc.enabledProviders.s3,
                gdrive: enabledProviders.gdrive !== undefined ? Boolean(enabledProviders.gdrive) : doc.enabledProviders.gdrive,
            };
        }

        if (defaultProvider && VALID_PROVIDERS.has(defaultProvider)) {
            doc.defaultProvider = defaultProvider;
        }

        if (s3 && typeof s3 === 'object') {
            doc.s3 = doc.s3 || {};
            if (typeof s3.endpoint === 'string') doc.s3.endpoint = s3.endpoint.trim();
            if (typeof s3.region === 'string') doc.s3.region = s3.region.trim() || 'auto';
            if (typeof s3.bucket === 'string') doc.s3.bucket = s3.bucket.trim();
            if (s3.forcePathStyle !== undefined) doc.s3.forcePathStyle = Boolean(s3.forcePathStyle);
            if (typeof s3.accessKeyId === 'string' && s3.accessKeyId.trim()) {
                doc.s3.accessKeyIdEnc = encrypt(s3.accessKeyId.trim());
            }
            if (typeof s3.secretAccessKey === 'string' && s3.secretAccessKey.trim()) {
                doc.s3.secretAccessKeyEnc = encrypt(s3.secretAccessKey.trim());
            }
        }

        if (gdrive && typeof gdrive === 'object') {
            doc.gdrive = doc.gdrive || {};
            if (['none', 'oauth2', 'service_account'].includes(gdrive.authMode)) {
                doc.gdrive.authMode = gdrive.authMode;
            }
            if (typeof gdrive.oauthClientId === 'string') doc.gdrive.oauthClientId = gdrive.oauthClientId.trim();
            if (typeof gdrive.oauthRedirectUri === 'string') doc.gdrive.oauthRedirectUri = gdrive.oauthRedirectUri.trim();
            if (typeof gdrive.oauthClientSecret === 'string' && gdrive.oauthClientSecret.trim()) {
                doc.gdrive.oauthClientSecretEnc = encrypt(gdrive.oauthClientSecret.trim());
            }
            if (typeof gdrive.serviceAccountJson === 'string' && gdrive.serviceAccountJson.trim()) {
                JSON.parse(gdrive.serviceAccountJson); // validate JSON syntax before saving
                doc.gdrive.serviceAccountJsonEnc = encrypt(gdrive.serviceAccountJson.trim());
                doc.gdrive.authMode = 'service_account';
                doc.gdrive.connectedAt = new Date();
                doc.gdrive.connectedBy = req.user.userId;
            }
            if (typeof gdrive.rootFolderId === 'string') doc.gdrive.rootFolderId = gdrive.rootFolderId.trim();
            if (typeof gdrive.sharedDriveId === 'string') doc.gdrive.sharedDriveId = gdrive.sharedDriveId.trim();
            if (gdrive.folderSyncEnabled !== undefined) {
                doc.gdrive.folderSyncEnabled = Boolean(gdrive.folderSyncEnabled);
            }
        }

        await doc.save();
        invalidateStorageConfigCache();

        await logAction(
            req.user,
            'STORAGE_CONFIG_UPDATED',
            `Updated storage config (enabled: ${Object.entries(doc.enabledProviders).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'})`,
            req
        );

        const summary = await getConfigSummary();
        res.json({ message: 'Storage configuration updated', ...summary });
    } catch (err) {
        console.error('[admin/storage] update config error:', err);
        res.status(400).json({ message: err.message || 'Failed to update storage configuration' });
    }
});

// GET /api/admin/storage/gdrive/connect — Generate OAuth2 URL for Admin only
router.get('/gdrive/connect', async (req, res) => {
    try {
        const config = await getStorageConfig({ forceRefresh: true });
        if (!config.gdrive?.oauthRedirectUri) {
            const fallbackRedirect = `${req.protocol}://${req.get('host')}/api/integrations/gdrive/callback`;
            config.gdrive = config.gdrive || {};
            config.gdrive.oauthRedirectUri = process.env.GDRIVE_REDIRECT_URI || fallbackRedirect;
        }
        const state = jwt.sign(
            { userId: req.user.userId, purpose: 'admin_gdrive_oauth' },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );
        const authUrl = gdriveProvider.getOAuthUrl(config, state);
        res.json({ authUrl });
    } catch (err) {
        res.status(400).json({ message: err.message || 'Could not start Google Drive OAuth flow' });
    }
});

// POST /api/admin/storage/gdrive/test
router.post('/gdrive/test', async (_req, res) => {
    try {
        const config = await getStorageConfig({ forceRefresh: true });
        const result = await gdriveProvider.testConnection(config);
        res.json(result);
    } catch (err) {
        res.status(400).json({ ok: false, message: err.message || 'Google Drive connection failed' });
    }
});

// DELETE /api/admin/storage/gdrive/disconnect
router.delete('/gdrive/disconnect', async (req, res) => {
    try {
        const doc = await StorageConfig.findOne({ key: 'default' });
        if (doc) {
            doc.enabledProviders.gdrive = false;
            if (doc.defaultProvider === 'gdrive') doc.defaultProvider = 'gridfs';
            doc.gdrive.authMode = 'none';
            doc.gdrive.oauthRefreshTokenEnc = null;
            doc.gdrive.serviceAccountJsonEnc = null;
            doc.gdrive.connectedEmail = '';
            doc.gdrive.connectedAt = null;
            doc.gdrive.connectedBy = null;
            await doc.save();
            invalidateStorageConfigCache();
        }
        await logAction(req.user, 'GDRIVE_DISCONNECTED', 'Admin disconnected Google Drive integration', req);
        const summary = await getConfigSummary();
        res.json({ message: 'Google Drive disconnected', ...summary });
    } catch (err) {
        res.status(500).json({ message: 'Failed to disconnect Google Drive' });
    }
});

// POST /api/admin/storage/s3/test
router.post('/s3/test', async (_req, res) => {
    try {
        const config = await getStorageConfig({ forceRefresh: true });
        const result = await s3Provider.testConnection(config);
        res.json(result);
    } catch (err) {
        res.status(400).json({ ok: false, message: err.message || 'S3 connection failed' });
    }
});

// PATCH /api/admin/storage/users/:id — Assign user storage platform (Admin only)
router.patch('/users/:id', async (req, res) => {
    try {
        const { storageProvider } = req.body || {};
        if (!VALID_PROVIDERS.has(storageProvider)) {
            return res.status(400).json({ message: 'Invalid storage provider. Use gridfs, s3, or gdrive.' });
        }

        const config = await getStorageConfig({ forceRefresh: true });
        if (storageProvider !== 'gridfs' && !config.enabledProviders?.[storageProvider]) {
            return res.status(400).json({
                message: `Enable "${storageProvider}" under Storage Providers before assigning it to users.`,
            });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const previous = user.storageProvider || 'gridfs';
        user.storageProvider = storageProvider;
        await user.save();
        await invalidateCached(`cache:user:${user.userId}`);

        await logAction(
            req.user,
            'USER_STORAGE_POLICY_UPDATED',
            `Changed storage provider for ${user.username} from ${previous} to ${storageProvider}`,
            req
        );

        res.json({
            message: `${user.username} assigned to ${storageProvider}`,
            userId: user.userId,
            storageProvider: user.storageProvider,
        });
    } catch (err) {
        console.error('[admin/storage] assign user provider error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/admin/storage/workspaces/:id — Assign workspace storage platform (Admin only)
router.patch('/workspaces/:id', async (req, res) => {
    try {
        const { storageProvider } = req.body || {};
        if (!VALID_PROVIDERS.has(storageProvider)) {
            return res.status(400).json({ message: 'Invalid storage provider. Use gridfs, s3, or gdrive.' });
        }

        const config = await getStorageConfig({ forceRefresh: true });
        if (storageProvider !== 'gridfs' && !config.enabledProviders?.[storageProvider]) {
            return res.status(400).json({
                message: `Enable "${storageProvider}" under Storage Providers before assigning it to workspaces.`,
            });
        }

        const workspace = await Workspace.findById(req.params.id);
        if (!workspace) return res.status(404).json({ message: 'Workspace not found' });

        const previous = workspace.storageProvider || 'gridfs';
        workspace.storageProvider = storageProvider;
        await workspace.save();

        await logAction(
            req.user,
            'WORKSPACE_STORAGE_POLICY_UPDATED',
            `Changed storage provider for workspace "${workspace.name}" from ${previous} to ${storageProvider}`,
            req
        );

        res.json({
            message: `Workspace "${workspace.name}" assigned to ${storageProvider}`,
            workspaceId: workspace._id,
            storageProvider: workspace.storageProvider,
        });
    } catch (err) {
        console.error('[admin/storage] assign workspace provider error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/admin/storage/users/:id/migrate — Migrate a user's existing assets to their assigned provider
router.post('/users/:id/migrate', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const targetProviderName = user.storageProvider || 'gridfs';
        const config = await getStorageConfig({ forceRefresh: true });
        if (targetProviderName !== 'gridfs' && !config.enabledProviders?.[targetProviderName]) {
            return res.status(400).json({ message: `Target provider "${targetProviderName}" is disabled.` });
        }
        const targetProvider = getProviderInstance(targetProviderName);

        const assetsToMigrate = await Asset.find({
            userId: user.userId,
            workspaceId: null,
            isTrashed: { $ne: true },
            storageProvider: { $ne: targetProviderName },
        });

        let migrated = 0;
        let failed = 0;

        for (const asset of assetsToMigrate) {
            try {
                const { provider: srcProvider, storageConfig: srcCfg } = await resolveAssetProvider(asset);
                const readStream = await srcProvider.getReadStream(asset, null, srcCfg);
                const putResult = await targetProvider.putStream(
                    { userId: asset.userId, workspaceId: asset.workspaceId, folderId: asset.folderId },
                    readStream,
                    {
                        filename: asset.filename,
                        originalName: asset.originalName,
                        mimeType: asset.mimeType,
                    },
                    config
                );

                const oldAssetRef = {
                    storageProvider: asset.storageProvider || 'gridfs',
                    storageKey: asset.storageKey || asset.filename,
                    filename: asset.filename,
                };

                asset.storageProvider = targetProviderName;
                asset.storageKey = putResult.storageKey;
                asset.storageMeta = putResult.providerMeta || {};
                if (putResult.checksum) asset.checksum = putResult.checksum;
                await asset.save();

                await srcProvider.deleteObject(oldAssetRef, srcCfg).catch(() => {});
                await invalidateCached([
                    `cache:asset_meta:${asset.userId}:${asset.filename}`,
                ]);
                migrated++;
            } catch (err) {
                console.warn(`[migrate] Failed asset ${asset._id}:`, err.message);
                failed++;
            }
        }

        await logAction(
            req.user,
            'USER_STORAGE_MIGRATED',
            `Migrated ${migrated} assets (${failed} failed) for ${user.username} to ${targetProviderName}`,
            req
        );

        res.json({
            message: `Migrated ${migrated} of ${assetsToMigrate.length} assets to ${targetProviderName}`,
            migrated,
            failed,
            total: assetsToMigrate.length,
        });
    } catch (err) {
        console.error('[admin/storage] migrate error:', err);
        res.status(500).json({ message: 'Migration failed' });
    }
});

/**
 * Browser OAuth2 redirect callback for Admin Google Drive authorization.
 * Mounted at GET /api/integrations/gdrive/callback so Google can redirect without Bearer header;
 * authenticated strictly via short-lived JWT `state` signed by an Admin user.
 */
async function gdriveOAuthCallback(req, res) {
    try {
        const { code, state, error } = req.query;
        if (error) {
            return res.redirect(`/admin?view=storage&gdrive=error&reason=${encodeURIComponent(String(error))}`);
        }
        if (!code || !state) {
            return res.status(400).send('Missing authorization code or state');
        }

        const decoded = jwt.verify(String(state), process.env.JWT_SECRET);
        if (decoded?.purpose !== 'admin_gdrive_oauth' || !decoded.userId) {
            return res.status(403).send('Invalid OAuth state');
        }

        const adminUser = await User.findOne({ userId: decoded.userId, role: 'admin' }).lean();
        if (!adminUser) {
            return res.status(403).send('Admin access required');
        }

        const config = await getStorageConfig({ forceRefresh: true });
        if (!config.gdrive?.oauthRedirectUri) {
            config.gdrive = config.gdrive || {};
            config.gdrive.oauthRedirectUri = process.env.GDRIVE_REDIRECT_URI || `${req.protocol}://${req.get('host')}/api/integrations/gdrive/callback`;
        }

        const { tokens, email } = await gdriveProvider.exchangeOAuthCode(config, String(code));
        if (!tokens.refresh_token && !config.gdrive?.oauthRefreshTokenEnc) {
            return res.redirect('/admin?view=storage&gdrive=error&reason=missing_refresh_token');
        }

        config.gdrive.authMode = 'oauth2';
        if (tokens.refresh_token) {
            config.gdrive.oauthRefreshTokenEnc = encrypt(tokens.refresh_token);
        }
        config.gdrive.connectedEmail = email || config.gdrive.connectedEmail || '';
        config.gdrive.connectedAt = new Date();
        config.gdrive.connectedBy = adminUser.userId;
        config.enabledProviders.gdrive = true;
        await config.save();
        invalidateStorageConfigCache();

        await logAction(
            adminUser,
            'GDRIVE_CONNECTED',
            `Admin connected Google Drive (${config.gdrive.connectedEmail || 'OAuth2'})`,
            req
        );

        return res.redirect('/admin?view=storage&gdrive=connected');
    } catch (err) {
        console.error('[admin/storage] gdrive callback error:', err);
        return res.redirect(`/admin?view=storage&gdrive=error&reason=${encodeURIComponent(err.message || 'oauth_failed')}`);
    }
}

module.exports = {
    adminStorageRouter: router,
    gdriveOAuthCallback,
};
