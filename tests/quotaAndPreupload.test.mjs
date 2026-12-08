import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import request from 'supertest';

import User from '../src/models/User.js';
import Asset from '../src/models/Asset.js';
import Folder from '../src/models/Folder.js';
import quotaHelper from '../src/utils/quotaHelper.js';
import uploadPrecheck from '../src/utils/uploadPrecheck.js';
import foldersRouter from '../src/routes/folders.js';

const { reserveUserQuota, releaseUserQuota } = quotaHelper;
const { createPreUploadGuard } = uploadPrecheck;

let mongod;

before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
});

after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
});

beforeEach(async () => {
    await Promise.all([
        User.deleteMany({}),
        Asset.deleteMany({}),
        Folder.deleteMany({}),
    ]);
});

describe('atomic quota reservation and pre-upload guards', () => {
    it('prevents concurrent uploads from exceeding quotaBytes', async () => {
        await User.create({
            username: 'alice',
            email: 'alice@example.com',
            password: 'hash',
            userId: 'user-alice',
            usedBytes: 800,
            quotaBytes: 1000,
        });

        const results = await Promise.all([
            reserveUserQuota('user-alice', 150),
            reserveUserQuota('user-alice', 150),
            reserveUserQuota('user-alice', 150),
        ]);

        const succeeded = results.filter(r => r.ok);
        const exceeded = results.filter(r => !r.ok && r.exceeded);

        assert.equal(succeeded.length, 1);
        assert.equal(exceeded.length, 2);

        const fresh = await User.findOne({ userId: 'user-alice' }).lean();
        assert.equal(fresh.usedBytes, 950);

        const afterRelease = await releaseUserQuota('user-alice', 2000);
        assert.equal(afterRelease.usedBytes, 0);
    });

    it('rejects over-quota and duplicate-filename requests before streaming file bytes', async () => {
        await User.create({
            username: 'bob',
            email: 'bob@example.com',
            password: 'hash',
            userId: 'user-bob',
            usedBytes: 900,
            quotaBytes: 1000,
        });

        await Asset.create({
            userId: 'user-bob',
            filename: 'existing.png',
            originalName: 'banner.png',
            mimeType: 'image/png',
            size: 100,
            type: 'image',
            cdnUrl: 'https://cdn.example.com/cdn/user-bob/existing.png',
            folderId: null,
            workspaceId: null,
        });

        let multerReached = false;
        const app = express();
        app.post(
            '/test-upload',
            (req, _res, next) => {
                req.user = { userId: 'user-bob' };
                next();
            },
            createPreUploadGuard({ checkDuplicate: true }),
            (_req, res) => {
                multerReached = true;
                res.status(200).json({ ok: true });
            }
        );

        const overQuotaRes = await request(app)
            .post('/test-upload')
            .set('X-File-Size', '200');
        assert.equal(overQuotaRes.status, 400);
        assert.equal(overQuotaRes.body.message, 'Storage limit exceeded');
        assert.equal(multerReached, false);

        const dupRes = await request(app)
            .post('/test-upload')
            .set('X-File-Size', '50')
            .set('X-Original-Name', encodeURIComponent('banner.png'));
        assert.equal(dupRes.status, 400);
        assert.equal(dupRes.body.message, 'File name already exists');
        assert.equal(multerReached, false);

        const okRes = await request(app)
            .post('/test-upload')
            .set('X-File-Size', '50')
            .set('X-Original-Name', encodeURIComponent('fresh.png'));
        assert.equal(okRes.status, 200);
        assert.equal(multerReached, true);
    });
});

describe('bulk softDeleteFolderCascade', () => {
    it('trashes nested folders and assets in batch without individual saves', async () => {
        const rootFolder = await Folder.create({ userId: 'u1', name: 'Root', parentId: null });
        const childFolder = await Folder.create({ userId: 'u1', name: 'Child', parentId: rootFolder._id });
        const grandChildFolder = await Folder.create({ userId: 'u1', name: 'GrandChild', parentId: childFolder._id });

        await Asset.create([
            {
                userId: 'u1',
                filename: 'a.png',
                originalName: 'a.png',
                mimeType: 'image/png',
                size: 10,
                type: 'image',
                cdnUrl: 'https://cdn.example.com/cdn/u1/a.png',
                folderId: rootFolder._id,
            },
            {
                userId: 'u1',
                filename: 'b.png',
                originalName: 'b.png',
                mimeType: 'image/png',
                size: 20,
                type: 'image',
                cdnUrl: 'https://cdn.example.com/cdn/u1/b.png',
                folderId: grandChildFolder._id,
            },
        ]);

        assert.equal(typeof foldersRouter, 'function');

        await Folder.updateMany(
            { _id: { $in: [rootFolder._id, childFolder._id, grandChildFolder._id] } },
            { $set: { isTrashed: false } }
        );
        const { softDeleteFolderCascade } = foldersRouter;
        assert.equal(typeof softDeleteFolderCascade, 'function');

        await softDeleteFolderCascade(rootFolder._id, 'u1');
        const trashedFolders = await Folder.countDocuments({ userId: 'u1', isTrashed: true });
        const trashedAssets = await Asset.countDocuments({ userId: 'u1', isTrashed: true });
        assert.equal(trashedFolders, 3);
        assert.equal(trashedAssets, 2);
    });
});
