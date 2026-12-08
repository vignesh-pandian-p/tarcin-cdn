const mongoose = require('mongoose');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { StorageProvider, trackStreamStats } = require('./StorageProvider');

class GridFSProvider extends StorageProvider {
    constructor() {
        super('gridfs');
    }

    getBucket() {
        if (!mongoose.connection.db) {
            throw new Error('MongoDB connection is not established');
        }
        return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
    }

    async putStream(ctx, stream, meta = {}) {
        const bucket = this.getBucket();
        const ext = path.extname(meta.originalName || '');
        const filename = meta.filename || `${uuidv4()}${ext}`;

        const uploadStream = bucket.openUploadStream(filename, {
            metadata: {
                userId: ctx.userId,
                originalName: meta.originalName,
                mimetype: meta.mimeType,
            },
        });

        const tracker = trackStreamStats(stream);

        await new Promise((resolve, reject) => {
            stream.on('error', reject);
            uploadStream.on('error', reject);
            uploadStream.on('finish', resolve);
            stream.pipe(uploadStream);
        });

        const stats = tracker.getStats();
        return {
            storageProvider: 'gridfs',
            filename,
            storageKey: filename,
            size: stats.size,
            checksum: stats.checksum,
            providerMeta: {
                bucketName: 'assets',
                gridFsId: uploadStream.id,
            },
        };
    }

    async replaceStream(asset, stream, meta = {}) {
        const uploaded = await this.putStream(
            { userId: asset.userId },
            stream,
            { originalName: meta.originalName || asset.originalName, mimeType: meta.mimeType }
        );

        const bucket = this.getBucket();
        const newGridFsId = uploaded.providerMeta.gridFsId;
        const targetFilename = asset.storageKey || asset.filename;
        const oldFiles = await bucket.find({
            filename: targetFilename,
            _id: { $ne: newGridFsId },
        }).toArray();

        await bucket.rename(newGridFsId, targetFilename);
        await mongoose.connection.db.collection('assets.files').updateOne(
            { _id: newGridFsId },
            {
                $set: {
                    'metadata.userId': asset.userId,
                    'metadata.originalName': meta.originalName || asset.originalName,
                    'metadata.mimetype': meta.mimeType || asset.mimeType,
                },
            }
        );

        if (!meta.keepOldObject) {
            for (const oldFile of oldFiles) {
                try {
                    await bucket.delete(oldFile._id);
                } catch (err) {
                    console.warn(`[GridFS] Failed to delete replaced file ${oldFile._id}:`, err.message);
                }
            }
        }

        return {
            storageProvider: 'gridfs',
            storageKey: targetFilename,
            filename: targetFilename,
            size: uploaded.size,
            checksum: uploaded.checksum,
            providerMeta: {
                bucketName: 'assets',
                gridFsId: newGridFsId,
                previousGridFsIds: oldFiles.map(f => f._id),
            },
        };
    }

    async findLatestGridFsFile(bucket, assetOrFilename) {
        const gridFsId = typeof assetOrFilename === 'object' ? assetOrFilename?.storageMeta?.gridFsId : null;
        if (gridFsId && mongoose.Types.ObjectId.isValid(gridFsId)) {
            const byId = await bucket.find({ _id: new mongoose.Types.ObjectId(gridFsId) }).limit(1).toArray();
            if (byId.length) return byId[0];
        }
        const key = typeof assetOrFilename === 'string'
            ? assetOrFilename
            : (assetOrFilename.storageKey || assetOrFilename.filename);
        const files = await bucket.find({ filename: key }).sort({ uploadDate: -1 }).limit(1).toArray();
        return files[0] || null;
    }

    async getObjectInfo(assetOrFilename) {
        const key = typeof assetOrFilename === 'string'
            ? assetOrFilename
            : (assetOrFilename.storageKey || assetOrFilename.filename);
        const bucket = this.getBucket();
        const file = await this.findLatestGridFsFile(bucket, assetOrFilename);
        if (!file) return null;
        return {
            id: file._id,
            size: file.length,
            mimeType: file.metadata?.mimetype || null,
            key,
        };
    }

    async getReadStream(assetOrFilename, range = null) {
        const bucket = this.getBucket();
        const file = await this.findLatestGridFsFile(bucket, assetOrFilename);
        const streamOpts = (range && Number.isFinite(range.start) && Number.isFinite(range.end))
            ? { start: range.start, end: range.end + 1 }
            : undefined;
        if (file?._id) {
            return bucket.openDownloadStream(file._id, streamOpts);
        }
        const key = typeof assetOrFilename === 'string'
            ? assetOrFilename
            : (assetOrFilename.storageKey || assetOrFilename.filename);
        return bucket.openDownloadStreamByName(key, streamOpts);
    }

    async copyObject(asset, newFilename) {
        const sourceKey = asset.storageKey || asset.filename;
        const bucket = this.getBucket();
        const downloadStream = bucket.openDownloadStreamByName(sourceKey);
        const uploadStream = bucket.openUploadStream(newFilename, {
            contentType: asset.mimeType,
            metadata: {
                userId: asset.userId,
                originalName: asset.originalName,
                mimetype: asset.mimeType,
            },
        });

        await new Promise((resolve, reject) => {
            downloadStream.on('error', reject);
            uploadStream.on('error', reject);
            uploadStream.on('finish', resolve);
            downloadStream.pipe(uploadStream);
        });

        return {
            storageProvider: 'gridfs',
            storageKey: newFilename,
            filename: newFilename,
            providerMeta: { gridFsId: uploadStream.id },
        };
    }

    async deleteObject(assetOrFilename) {
        if (!assetOrFilename || !mongoose.connection.db) return;
        const key = typeof assetOrFilename === 'string'
            ? assetOrFilename
            : (assetOrFilename.storageKey || assetOrFilename.filename);
        if (!key) return;
        try {
            const bucket = this.getBucket();
            const files = await bucket.find({ filename: key }).toArray();
            for (const file of files) {
                await bucket.delete(file._id);
            }
        } catch (err) {
            console.warn(`[GridFS] Could not delete "${key}":`, err.message);
        }
    }

    async deleteUserObjects(userId) {
        if (!userId || !mongoose.connection.db) return;
        try {
            const bucket = this.getBucket();
            const files = await bucket.find({ 'metadata.userId': userId }).toArray();
            for (const file of files) {
                await bucket.delete(file._id);
            }
        } catch (err) {
            console.warn(`[GridFS] Could not delete user files "${userId}":`, err.message);
        }
    }
}

module.exports = new GridFSProvider();
