const mongoose = require('mongoose');

const storageConfigSchema = new mongoose.Schema({
    key: {
        type: String,
        default: 'default',
        unique: true,
    },
    enabledProviders: {
        gridfs: { type: Boolean, default: true },
        s3: { type: Boolean, default: false },
        gdrive: { type: Boolean, default: false },
    },
    defaultProvider: {
        type: String,
        enum: ['gridfs', 's3', 'gdrive'],
        default: 'gridfs',
    },
    s3: {
        endpoint: { type: String, default: '' },
        region: { type: String, default: 'auto' },
        bucket: { type: String, default: '' },
        accessKeyIdEnc: { type: String, default: null },
        secretAccessKeyEnc: { type: String, default: null },
        forcePathStyle: { type: Boolean, default: false },
    },
    gdrive: {
        authMode: {
            type: String,
            enum: ['none', 'oauth2', 'service_account'],
            default: 'none',
        },
        oauthClientId: { type: String, default: '' },
        oauthClientSecretEnc: { type: String, default: null },
        oauthRedirectUri: { type: String, default: '' },
        oauthRefreshTokenEnc: { type: String, default: null },
        serviceAccountJsonEnc: { type: String, default: null },
        connectedEmail: { type: String, default: '' },
        rootFolderId: { type: String, default: '' },
        sharedDriveId: { type: String, default: '' },
        folderSyncEnabled: { type: Boolean, default: true },
        connectedAt: { type: Date, default: null },
        connectedBy: { type: String, default: null },
    },
}, { timestamps: true });

storageConfigSchema.methods.toSafeObject = function toSafeObject() {
    const obj = this.toObject();
    return {
        enabledProviders: obj.enabledProviders || { gridfs: true, s3: false, gdrive: false },
        defaultProvider: obj.defaultProvider || 'gridfs',
        s3: {
            endpoint: obj.s3?.endpoint || '',
            region: obj.s3?.region || 'auto',
            bucket: obj.s3?.bucket || '',
            forcePathStyle: Boolean(obj.s3?.forcePathStyle),
            configured: Boolean(
                (obj.s3?.bucket || process.env.S3_BUCKET) &&
                ((obj.s3?.accessKeyIdEnc && obj.s3?.secretAccessKeyEnc) ||
                    (process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY))
            ),
        },
        gdrive: {
            authMode: obj.gdrive?.authMode || 'none',
            oauthClientId: obj.gdrive?.oauthClientId || process.env.GDRIVE_CLIENT_ID || '',
            oauthRedirectUri: obj.gdrive?.oauthRedirectUri || process.env.GDRIVE_REDIRECT_URI || '',
            hasClientSecret: Boolean(obj.gdrive?.oauthClientSecretEnc || process.env.GDRIVE_CLIENT_SECRET),
            connected: Boolean(
                (obj.gdrive?.authMode === 'oauth2' && obj.gdrive?.oauthRefreshTokenEnc) ||
                (obj.gdrive?.authMode === 'service_account' && obj.gdrive?.serviceAccountJsonEnc)
            ),
            connectedEmail: obj.gdrive?.connectedEmail || '',
            rootFolderId: obj.gdrive?.rootFolderId || process.env.GDRIVE_ROOT_FOLDER_ID || '',
            sharedDriveId: obj.gdrive?.sharedDriveId || process.env.GDRIVE_SHARED_DRIVE_ID || '',
            folderSyncEnabled: obj.gdrive?.folderSyncEnabled !== false,
            connectedAt: obj.gdrive?.connectedAt || null,
            connectedBy: obj.gdrive?.connectedBy || null,
        },
    };
};

module.exports = mongoose.models.StorageConfig || mongoose.model('StorageConfig', storageConfigSchema);
