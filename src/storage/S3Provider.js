const crypto = require('crypto');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    DeleteObjectCommand,
    CopyObjectCommand,
    CreateMultipartUploadCommand,
    UploadPartCommand,
    CompleteMultipartUploadCommand,
    AbortMultipartUploadCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { decrypt } = require('../utils/cryptoUtils');
const { StorageProvider, trackStreamStats } = require('./StorageProvider');

const MULTIPART_PART_SIZE = 8 * 1024 * 1024; // 8 MB parts

class S3Provider extends StorageProvider {
    constructor() {
        super('s3');
    }

    resolveConfig(storageConfig) {
        const s3Cfg = storageConfig?.s3 || {};
        const endpoint = s3Cfg.endpoint || process.env.S3_ENDPOINT || '';
        const region = s3Cfg.region || process.env.S3_REGION || 'auto';
        const bucket = s3Cfg.bucket || process.env.S3_BUCKET || '';
        const forcePathStyle = Boolean(
            s3Cfg.forcePathStyle || process.env.S3_FORCE_PATH_STYLE === 'true'
        );

        const accessKeyId = s3Cfg.accessKeyIdEnc
            ? decrypt(s3Cfg.accessKeyIdEnc)
            : (process.env.S3_ACCESS_KEY_ID || '');
        const secretAccessKey = s3Cfg.secretAccessKeyEnc
            ? decrypt(s3Cfg.secretAccessKeyEnc)
            : (process.env.S3_SECRET_ACCESS_KEY || '');

        if (!bucket || !accessKeyId || !secretAccessKey) {
            throw new Error('S3 / R2 / MinIO storage is not configured by an administrator');
        }

        const client = new S3Client({
            region,
            ...(endpoint ? { endpoint } : {}),
            forcePathStyle,
            credentials: { accessKeyId, secretAccessKey },
        });

        return { client, bucket, endpoint, region };
    }

    async putStream(ctx, stream, meta = {}, storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const ext = path.extname(meta.originalName || '');
        const filename = meta.filename || `${uuidv4()}${ext}`;
        const storageKey = `users/${ctx.userId}/${filename}`;

        const tracker = trackStreamStats(stream);

        // Stream into bounded multipart parts so huge streams never buffer entirely in RAM
        let uploadId = null;
        const parts = [];
        let partNumber = 1;
        let pendingChunks = [];
        let pendingLength = 0;

        try {
            const flushPart = async (buffer) => {
                if (!uploadId) {
                    const created = await client.send(new CreateMultipartUploadCommand({
                        Bucket: bucket,
                        Key: storageKey,
                        ContentType: meta.mimeType || 'application/octet-stream',
                    }));
                    uploadId = created.UploadId;
                }
                const res = await client.send(new UploadPartCommand({
                    Bucket: bucket,
                    Key: storageKey,
                    UploadId: uploadId,
                    PartNumber: partNumber,
                    Body: buffer,
                    ContentLength: buffer.length,
                }));
                parts.push({ ETag: res.ETag, PartNumber: partNumber });
                partNumber++;
            };

            for await (const chunk of stream) {
                pendingChunks.push(chunk);
                pendingLength += chunk.length;
                if (pendingLength >= MULTIPART_PART_SIZE) {
                    const combined = Buffer.concat(pendingChunks, pendingLength);
                    pendingChunks = [];
                    pendingLength = 0;
                    await flushPart(combined);
                }
            }

            const remainder = pendingLength > 0 ? Buffer.concat(pendingChunks, pendingLength) : Buffer.alloc(0);

            if (!uploadId) {
                // Single small PutObject (< 8 MB) — avoids multipart roundtrips
                const putRes = await client.send(new PutObjectCommand({
                    Bucket: bucket,
                    Key: storageKey,
                    Body: remainder,
                    ContentLength: remainder.length,
                    ContentType: meta.mimeType || 'application/octet-stream',
                }));
                const stats = tracker.getStats();
                return {
                    storageProvider: 's3',
                    filename,
                    storageKey,
                    size: stats.size,
                    checksum: stats.checksum,
                    providerMeta: { bucket, etag: putRes.ETag },
                };
            }

            if (remainder.length > 0) {
                await flushPart(remainder);
            }

            const completed = await client.send(new CompleteMultipartUploadCommand({
                Bucket: bucket,
                Key: storageKey,
                UploadId: uploadId,
                MultipartUpload: { Parts: parts },
            }));

            const stats = tracker.getStats();
            return {
                storageProvider: 's3',
                filename,
                storageKey,
                size: stats.size,
                checksum: stats.checksum,
                providerMeta: { bucket, etag: completed.ETag },
            };
        } catch (err) {
            if (uploadId) {
                await client.send(new AbortMultipartUploadCommand({
                    Bucket: bucket,
                    Key: storageKey,
                    UploadId: uploadId,
                })).catch(() => {});
            }
            throw err;
        }
    }

    async replaceStream(asset, stream, meta = {}, storageConfig = null) {
        const previousKey = asset.storageKey;
        const uploaded = await this.putStream(
            { userId: asset.userId },
            stream,
            {
                originalName: meta.originalName || asset.originalName,
                mimeType: meta.mimeType || asset.mimeType,
            },
            storageConfig
        );

        if (!meta.keepOldObject && previousKey && previousKey !== uploaded.storageKey) {
            await this.deleteObject({ storageKey: previousKey }, storageConfig).catch(() => {});
        }

        return uploaded;
    }

    async getObjectInfo(asset, storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const key = asset.storageKey || `users/${asset.userId}/${asset.filename}`;
        try {
            const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
            return {
                id: head.ETag || key,
                size: head.ContentLength || asset.size || 0,
                mimeType: head.ContentType || asset.mimeType || null,
                key,
            };
        } catch (err) {
            if (err?.$metadata?.httpStatusCode === 404 || err.name === 'NotFound') return null;
            throw err;
        }
    }

    async getReadStream(asset, range = null, storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const key = asset.storageKey || `users/${asset.userId}/${asset.filename}`;
        const rangeHeader = (range && Number.isFinite(range.start) && Number.isFinite(range.end))
            ? `bytes=${range.start}-${range.end}`
            : undefined;
        const res = await client.send(new GetObjectCommand({
            Bucket: bucket,
            Key: key,
            ...(rangeHeader ? { Range: rangeHeader } : {}),
        }));
        return res.Body;
    }

    async copyObject(asset, newFilename, storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const sourceKey = asset.storageKey || `users/${asset.userId}/${asset.filename}`;
        const destKey = `users/${asset.userId}/${newFilename}`;
        await client.send(new CopyObjectCommand({
            Bucket: bucket,
            CopySource: `${bucket}/${sourceKey}`,
            Key: destKey,
        }));
        return {
            storageProvider: 's3',
            storageKey: destKey,
            filename: newFilename,
            providerMeta: { bucket },
        };
    }

    async deleteObject(asset, storageConfig = null) {
        const key = asset?.storageKey;
        if (!key) return;
        const { client, bucket } = this.resolveConfig(storageConfig);
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch((err) => {
            console.warn(`[S3] Could not delete "${key}":`, err.message);
        });
    }

    async createPresignedPutUrl({ userId, filename, mimeType, expiresIn = 900 }, storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const key = `users/${userId}/${filename}`;
        const command = new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            ContentType: mimeType || 'application/octet-stream',
        });
        const url = await getSignedUrl(client, command, { expiresIn });
        return { url, key, bucket, expiresIn };
    }

    async testConnection(storageConfig = null) {
        const { client, bucket } = this.resolveConfig(storageConfig);
        const probeKey = `.tarcin-health-${crypto.randomBytes(4).toString('hex')}`;
        try {
            await client.send(new HeadObjectCommand({ Bucket: bucket, Key: probeKey }));
        } catch (err) {
            const status = err?.$metadata?.httpStatusCode;
            if (status === 404 || err.name === 'NotFound') {
                return { ok: true, provider: 's3', bucket };
            }
            throw err;
        }
        return { ok: true, provider: 's3', bucket };
    }
}

module.exports = new S3Provider();
