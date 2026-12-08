const StorageConfig = require('../models/StorageConfig');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const gridfsProvider = require('./GridFSProvider');
const s3Provider = require('./S3Provider');
const gdriveProvider = require('./GDriveProvider');

const PROVIDERS = {
    gridfs: gridfsProvider,
    s3: s3Provider,
    gdrive: gdriveProvider,
};

let cachedConfig = null;
let cachedAt = 0;
const CONFIG_TTL_MS = 10000;

async function getStorageConfig({ forceRefresh = false } = {}) {
    const now = Date.now();
    if (!forceRefresh && cachedConfig && now - cachedAt < CONFIG_TTL_MS) {
        return cachedConfig;
    }

    let doc = await StorageConfig.findOne({ key: 'default' });
    if (!doc) {
        doc = await StorageConfig.create({
            key: 'default',
            enabledProviders: {
                gridfs: true,
                s3: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID),
                gdrive: Boolean(process.env.GDRIVE_SERVICE_ACCOUNT_JSON || process.env.GDRIVE_REFRESH_TOKEN),
            },
            defaultProvider: 'gridfs',
        });
    }

    cachedConfig = doc;
    cachedAt = now;
    return doc;
}

function invalidateStorageConfigCache() {
    cachedConfig = null;
    cachedAt = 0;
}

function getProviderInstance(providerName = 'gridfs') {
    return PROVIDERS[providerName] || gridfsProvider;
}

/**
 * Determine which storage backend an upload MUST use based on Admin-assigned
 * workspace or user storage policy. Regular users cannot override this.
 */
async function resolveUploadPolicy({ userId, workspaceId } = {}) {
    const config = await getStorageConfig();
    let assignedProvider = config.defaultProvider || 'gridfs';

    if (workspaceId) {
        const ws = await Workspace.findById(workspaceId, 'storageProvider').lean();
        if (ws?.storageProvider) assignedProvider = ws.storageProvider;
    } else if (userId) {
        const user = await User.findOne({ userId }, 'storageProvider').lean();
        if (user?.storageProvider) assignedProvider = user.storageProvider;
    }

    if (!PROVIDERS[assignedProvider]) {
        assignedProvider = 'gridfs';
    }

    const enabled = config.enabledProviders?.[assignedProvider];
    if (assignedProvider !== 'gridfs' && !enabled) {
        const err = new Error(`Assigned storage platform "${assignedProvider}" is currently disabled by administrator.`);
        err.status = 503;
        throw err;
    }

    return {
        providerName: assignedProvider,
        provider: PROVIDERS[assignedProvider],
        storageConfig: config,
    };
}

/**
 * Resolve the storage provider that actually holds an existing asset's bytes.
 */
async function resolveAssetProvider(asset) {
    const providerName = asset?.storageProvider || 'gridfs';
    const provider = getProviderInstance(providerName);
    const storageConfig = providerName === 'gridfs' ? null : await getStorageConfig();
    return { providerName, provider, storageConfig };
}

module.exports = {
    PROVIDERS,
    getStorageConfig,
    invalidateStorageConfigCache,
    getProviderInstance,
    resolveUploadPolicy,
    resolveAssetProvider,
};
