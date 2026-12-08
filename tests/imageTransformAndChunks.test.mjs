import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';

import User from '../src/models/User.js';
import Asset from '../src/models/Asset.js';
import StorageConfig from '../src/models/StorageConfig.js';
import UploadSession from '../src/models/UploadSession.js';
import storagePkg from '../src/storage/index.js';
import imageTransform from '../src/utils/imageTransform.js';
import chunkUploadsRouter from '../src/routes/chunkUploads.js';

const { parseImageTransform, transformImageBuffer } = imageTransform;
const { invalidateStorageConfigCache } = storagePkg;

let mongod;

before(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    process.env.CDN_BASE_URL = 'https://cdn.example.com/cdn';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
});

after(async () => {
    // Allow async background text indexing callback to finish/no-op cleanly before closing connection
    await new Promise(r => setTimeout(r, 50));
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
});

beforeEach(async () => {
    invalidateStorageConfigCache();
    await Promise.all([
        User.deleteMany({}),
        Asset.deleteMany({}),
        StorageConfig.deleteMany({}),
        UploadSession.deleteMany({}),
    ]);
});

describe('CDN dynamic image transform pipeline', () => {
    it('clamps transform params, supports format=auto negotiation, and transforms buffers via sharp', async () => {
        const tx = parseImageTransform(
            { query: { w: '9999', q: '2', format: 'auto' }, headers: { accept: 'image/avif,image/webp' } },
            'image/png'
        );
        assert.equal(tx.width, 4096);
        assert.equal(tx.quality, 10);
        assert.equal(tx.format, 'avif');
        assert.equal(tx.varyAccept, true);
        assert.match(tx.variant, /^tx-/);

        assert.equal(parseImageTransform({ query: { w: '200' }, headers: {} }, 'image/svg+xml'), null);

        const pngBuf = await sharp({
            create: { width: 120, height: 80, channels: 3, background: { r: 37, g: 99, b: 235 } },
        }).png().toBuffer();

        const res = await transformImageBuffer(pngBuf, { width: 60, quality: 75, format: 'webp' });
        assert.equal(res.contentType, 'image/webp');
        const meta = await sharp(res.buffer).metadata();
        assert.equal(meta.width, 60);
        assert.equal(meta.format, 'webp');
    });
});

describe('chunked resumable uploads API', () => {
    it('initializes, receives out-of-order chunks, reports status, and assembles asset in GridFS', async () => {
        const user = await User.create({
            username: 'chunker',
            email: 'chunker@example.com',
            password: 'hash',
            userId: 'uid-chunker',
            usedBytes: 0,
            quotaBytes: 500000,
        });
        await StorageConfig.create({
            key: 'default',
            enabledProviders: { gridfs: true, s3: false, gdrive: false },
            defaultProvider: 'gridfs',
        });

        const app = express();
        app.set('io', { to: () => ({ emit: () => {} }) });
        app.use(express.json());
        app.use('/api/uploads', chunkUploadsRouter);

        const token = jwt.sign({ userId: user.userId, role: 'user', username: user.username }, process.env.JWT_SECRET);

        const chunkSize = 256 * 1024;
        const part0 = Buffer.alloc(chunkSize, 'a');
        const part1 = Buffer.from('TarcinCDN-tail!');
        const totalSize = part0.length + part1.length;

        const initRes = await request(app)
            .post('/api/uploads/init')
            .set('Authorization', `Bearer ${token}`)
            .send({
                originalName: 'notes.txt',
                mimeType: 'text/plain',
                totalSize,
                chunkSize,
            });
        assert.equal(initRes.status, 201);
        assert.equal(initRes.body.totalChunks, 2);
        const { uploadId } = initRes.body;

        const put1 = await request(app)
            .put(`/api/uploads/${uploadId}/chunk?index=1`)
            .set('Authorization', `Bearer ${token}`)
            .set('Content-Type', 'application/octet-stream')
            .send(part1);
        assert.equal(put1.status, 200);

        const statusRes = await request(app)
            .get(`/api/uploads/${uploadId}/status`)
            .set('Authorization', `Bearer ${token}`);
        assert.equal(statusRes.status, 200);
        assert.deepEqual(statusRes.body.uploadedChunks, [1]);

        const put0 = await request(app)
            .put(`/api/uploads/${uploadId}/chunk?index=0`)
            .set('Authorization', `Bearer ${token}`)
            .set('Content-Type', 'application/octet-stream')
            .send(part0);
        assert.equal(put0.status, 200);

        const completeRes = await request(app)
            .post(`/api/uploads/${uploadId}/complete`)
            .set('Authorization', `Bearer ${token}`)
            .send({});
        assert.equal(completeRes.status, 201);
        assert.equal(completeRes.body.image.originalName, 'notes.txt');
        assert.equal(completeRes.body.image.size, totalSize);
        assert.equal(completeRes.body.image.storageProvider, 'gridfs');

        const updatedUser = await User.findOne({ userId: user.userId }).lean();
        assert.equal(updatedUser.usedBytes, totalSize);
    });
});
