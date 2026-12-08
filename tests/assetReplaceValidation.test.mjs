import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import User from '../src/models/User.js';
import Asset from '../src/models/Asset.js';
import assetReplace from '../src/utils/assetReplace.js';

const { replaceAssetContent, detectAssetType } = assetReplace;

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
    ]);
});

describe('assetReplace extension & quota enforcement', () => {
    it('detects asset types cleanly across media, code, binary, and documents', () => {
        assert.equal(detectAssetType('image/png', 'photo.png'), 'image');
        assert.equal(detectAssetType('application/pdf', 'spec.pdf'), 'document');
        assert.equal(detectAssetType('text/plain', 'app.tsx'), 'code');
        assert.equal(detectAssetType('application/octet-stream', 'installer.exe'), 'binary');
    });

    it('rejects replacing a PDF asset with a JPG file or mismatched display extension', async () => {
        await User.create({
            username: 'charlie',
            email: 'charlie@example.com',
            password: 'hash',
            userId: 'u-charlie',
            usedBytes: 500,
            quotaBytes: 2000,
        });

        const asset = await Asset.create({
            userId: 'u-charlie',
            filename: 'abc123.pdf',
            originalName: 'datasheet.pdf',
            mimeType: 'application/pdf',
            size: 500,
            type: 'document',
            cdnUrl: 'https://cdn.example.com/cdn/u-charlie/abc123.pdf',
        });

        await assert.rejects(
            replaceAssetContent({
                asset,
                file: {
                    originalname: 'photo.jpg',
                    mimetype: 'image/jpeg',
                    size: 400,
                    gridFsId: new mongoose.Types.ObjectId(),
                },
                actorUser: { userId: 'u-charlie' },
            }),
            /Only "\.pdf" files can replace this asset/i
        );

        await assert.rejects(
            replaceAssetContent({
                asset,
                file: {
                    originalname: 'v2.pdf',
                    mimetype: 'application/pdf',
                    size: 400,
                    gridFsId: new mongoose.Types.ObjectId(),
                },
                requestedOriginalName: 'renamed.png',
                actorUser: { userId: 'u-charlie' },
            }),
            /Display file name must keep the "\.pdf" extension/i
        );
    });

    it('rejects replacement that exceeds user quota before mutating GridFS', async () => {
        await User.create({
            username: 'dana',
            email: 'dana@example.com',
            password: 'hash',
            userId: 'u-dana',
            usedBytes: 900,
            quotaBytes: 1000,
        });

        const asset = await Asset.create({
            userId: 'u-dana',
            filename: 'hero.png',
            originalName: 'hero.png',
            mimeType: 'image/png',
            size: 500,
            type: 'image',
            cdnUrl: 'https://cdn.example.com/cdn/u-dana/hero.png',
        });

        await assert.rejects(
            replaceAssetContent({
                asset,
                file: {
                    originalname: 'hero-hires.png',
                    mimetype: 'image/png',
                    size: 700,
                    gridFsId: new mongoose.Types.ObjectId(),
                },
                actorUser: { userId: 'u-dana' },
            }),
            /Storage limit exceeded/i
        );

        const freshUser = await User.findOne({ userId: 'u-dana' }).lean();
        assert.equal(freshUser.usedBytes, 900);
    });
});
