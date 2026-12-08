import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import User from '../src/models/User.js';
import Workspace from '../src/models/Workspace.js';
import StorageConfig from '../src/models/StorageConfig.js';
import storagePkg from '../src/storage/index.js';
import adminRouter from '../src/routes/admin.js';

const { resolveUploadPolicy, invalidateStorageConfigCache } = storagePkg;

let mongod;

before(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
});

after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
});

beforeEach(async () => {
    invalidateStorageConfigCache();
    await Promise.all([
        User.deleteMany({}),
        Workspace.deleteMany({}),
        StorageConfig.deleteMany({}),
    ]);
});

describe('Admin-only Storage Policy & Google Drive governance', () => {
    it('enforces admin-assigned provider per user and workspace and blocks disabled providers', async () => {
        await StorageConfig.create({
            key: 'default',
            enabledProviders: { gridfs: true, s3: false, gdrive: false },
            defaultProvider: 'gridfs',
            s3: { accessKeyIdEnc: 'enc-secret-id', secretAccessKeyEnc: 'enc-secret-key', bucket: 'my-bucket' },
            gdrive: { authMode: 'oauth2', oauthRefreshTokenEnc: 'enc-refresh', connectedEmail: 'admin@tarcin.in' },
        });

        const cfgDoc = await StorageConfig.findOne({ key: 'default' });
        const safe = cfgDoc.toSafeObject();
        assert.equal(safe.s3.accessKeyIdEnc, undefined);
        assert.equal(safe.s3.secretAccessKeyEnc, undefined);
        assert.equal(safe.gdrive.oauthRefreshTokenEnc, undefined);
        assert.equal(safe.gdrive.connected, true);

        await User.create({
            username: 'u-drive',
            email: 'udrive@example.com',
            password: 'hash',
            userId: 'uid-drive',
            storageProvider: 'gdrive',
        });

        await assert.rejects(
            resolveUploadPolicy({ userId: 'uid-drive' }),
            /Assigned storage platform "gdrive" is currently disabled/i
        );

        await StorageConfig.updateOne({ key: 'default' }, { $set: { 'enabledProviders.gdrive': true } });
        invalidateStorageConfigCache();

        const policy = await resolveUploadPolicy({ userId: 'uid-drive' });
        assert.equal(policy.providerName, 'gdrive');

        const ws = await Workspace.create({
            name: 'Shared S3 Team',
            createdBy: 'uid-drive',
            storageProvider: 's3',
            members: [{ userId: 'uid-drive', role: 'Owner' }],
        });
        await assert.rejects(
            resolveUploadPolicy({ userId: 'uid-drive', workspaceId: ws._id }),
            /Assigned storage platform "s3" is currently disabled/i
        );
    });

    it('blocks non-admin users from admin storage routes while allowing admin assignment', async () => {
        const regular = await User.create({
            username: 'regular',
            email: 'reg@example.com',
            password: 'hash',
            userId: 'uid-reg',
            role: 'user',
        });
        const admin = await User.create({
            username: 'boss',
            email: 'boss@example.com',
            password: 'hash',
            userId: 'uid-boss',
            role: 'admin',
        });

        await StorageConfig.create({
            key: 'default',
            enabledProviders: { gridfs: true, s3: true, gdrive: true },
            defaultProvider: 'gridfs',
        });

        const app = express();
        app.use(express.json());
        app.use('/api/admin', adminRouter);

        const userToken = jwt.sign({ userId: regular.userId, role: 'user' }, process.env.JWT_SECRET);
        const adminToken = jwt.sign({ userId: admin.userId, role: 'admin', _id: admin._id }, process.env.JWT_SECRET);

        const forbiddenRes = await request(app)
            .get('/api/admin/storage/config')
            .set('Authorization', `Bearer ${userToken}`);
        assert.equal(forbiddenRes.status, 403);

        const forbiddenAssign = await request(app)
            .patch(`/api/admin/storage/users/${regular._id}`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({ storageProvider: 'gdrive' });
        assert.equal(forbiddenAssign.status, 403);

        const adminAssign = await request(app)
            .patch(`/api/admin/storage/users/${regular._id}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ storageProvider: 'gdrive' });
        assert.equal(adminAssign.status, 200);
        assert.equal(adminAssign.body.storageProvider, 'gdrive');

        const updatedUser = await User.findById(regular._id).lean();
        assert.equal(updatedUser.storageProvider, 'gdrive');
    });
});
