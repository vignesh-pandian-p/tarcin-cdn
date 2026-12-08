const { resolveUploadPolicy, getProviderInstance, getStorageConfig } = require('./StoragePolicyResolver');

function normalizeId(val) {
    if (!val || val === 'null' || val === 'undefined') return null;
    return String(val);
}

class MulterPolicyStorage {
    _handleFile(req, file, cb) {
        const userId = req.user?.userId;
        const workspaceId = normalizeId(
            req.headers['x-workspace-id'] || req.body?.workspaceId || req.query?.workspaceId
        );
        const folderId = normalizeId(
            req.headers['x-folder-id'] || req.body?.folderId || req.query?.folderId
        );

        resolveUploadPolicy({ userId, workspaceId })
            .then(({ providerName, provider, storageConfig }) =>
                provider.putStream(
                    { userId, workspaceId, folderId },
                    file.stream,
                    { originalName: file.originalname, mimeType: file.mimetype },
                    storageConfig
                ).then((result) => ({ providerName, result }))
            )
            .then(({ providerName, result }) => {
                cb(null, {
                    filename: result.filename,
                    size: result.size,
                    storageProvider: providerName,
                    storageKey: result.storageKey,
                    checksum: result.checksum,
                    providerMeta: result.providerMeta || {},
                    gridFsId: result.providerMeta?.gridFsId || null,
                    bucketName: result.providerMeta?.bucketName || 'assets',
                });
            })
            .catch((err) => cb(err));
    }

    _removeFile(_req, file, cb) {
        const providerName = file?.storageProvider || 'gridfs';
        const provider = getProviderInstance(providerName);
        (providerName === 'gridfs' ? Promise.resolve(null) : getStorageConfig())
            .then((cfg) => provider.deleteObject(file, cfg))
            .then(() => cb(null))
            .catch((err) => cb(err));
    }
}

module.exports = new MulterPolicyStorage();
