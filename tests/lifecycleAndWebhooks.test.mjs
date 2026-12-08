import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';

import User from '../src/models/User.js';
import Asset from '../src/models/Asset.js';
import Folder from '../src/models/Folder.js';
import AssetVersion from '../src/models/AssetVersion.js';
import gridfsProvider from '../src/storage/GridFSProvider.js';
import assetReplace from '../src/utils/assetReplace.js';
import trashPurgeJob from '../src/jobs/trashPurgeJob.js';
import webhookDispatcher from '../src/utils/webhookDispatcher.js';

const { replaceAssetContent, restoreAssetVersion, deleteAssetVersion } = assetReplace;
const { runTrashPurge } = trashPurgeJob;
const { validateWebhookUrl, signPayload } = webhookDispatcher;

let mongod;

before(async () => {
    process.env.CDN_BASE_URL = 'https://cdn.example.com/cdn';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
});

after(async () => {
    await new Promise(r => setTimeout(r, 50));
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
});

beforeEach(async () => {
    await Promise.all([
        User.deleteMany({}),
        Asset.deleteMany({}),
        Folder.deleteMany({}),
        AssetVersion.deleteMany({}),
    ]);
});

describe('Asset version history & one-click rollback', () => {
    it('archives old revision on replace, restores v1 with constant cdnUrl, and frees quota on delete', async () => {
        await User.create({
            username: 'veruser',
            email: 'ver@example.com',
            password: 'hash',
            userId: 'u-ver',
            usedBytes: 5,
            quotaBytes: 50000,
        });

        const v1Buf = Buffer.from('v1-hi');
        const v1Upload = await gridfsProvider.putStream(
            { userId: 'u-ver' },
            Readable.from(v1Buf),
            { originalName: 'doc.txt', mimeType: 'text/plain' }
        );

        const asset = await Asset.create({
            userId: 'u-ver',
            filename: v1Upload.filename,
            originalName: 'doc.txt',
            mimeType: 'text/plain',
            size: v1Upload.size,
            type: 'code',
            cdnUrl: `https://cdn.example.com/cdn/u-ver/${v1Upload.filename}`,
            storageProvider: 'gridfs',
            storageKey: v1Upload.storageKey,
        });

        const v2Buf = Buffer.from('v2-updated-content');
        const v2Upload = await gridfsProvider.putStream(
            { userId: 'u-ver' },
            Readable.from(v2Buf),
            { originalName: 'doc.txt', mimeType: 'text/plain' }
        );

        const updated = await replaceAssetContent({
            asset,
            file: {
                originalname: 'doc.txt',
                mimetype: 'text/plain',
                size: v2Upload.size,
                filename: v2Upload.filename,
                storageProvider: 'gridfs',
                storageKey: v2Upload.storageKey,
                gridFsId: v2Upload.providerMeta.gridFsId,
            },
            actorUser: { userId: 'u-ver', username: 'veruser' },
        });

        assert.equal(updated.cdnUrl, asset.cdnUrl);
        assert.equal(updated.size, v2Buf.length);

        const versions = await AssetVersion.find({ assetId: asset._id }).lean();
        assert.equal(versions.length, 1);
        assert.equal(versions[0].size, v1Buf.length);

        const restored = await restoreAssetVersion({
            asset: updated,
            versionId: versions[0]._id,
            actorUser: { userId: 'u-ver', username: 'veruser' },
        });
        assert.equal(restored.cdnUrl, asset.cdnUrl);
        assert.equal(restored.size, v1Buf.length);

        const liveStream = await gridfsProvider.getReadStream(restored);
        const liveBytes = await new Promise((resolve) => {
            const chunks = [];
            liveStream.on('data', c => chunks.push(c));
            liveStream.on('end', () => resolve(Buffer.concat(chunks)));
        });
        assert.equal(liveBytes.toString(), 'v1-hi');

        const remainingVersions = await AssetVersion.find({ assetId: asset._id }).lean();
        assert.equal(remainingVersions.length, 1);
        assert.equal(remainingVersions[0].size, v2Buf.length);

        const delRes = await deleteAssetVersion({
            asset: restored,
            versionId: remainingVersions[0]._id,
            actorUser: { userId: 'u-ver' },
        });
        assert.equal(delRes.freedBytes, v2Buf.length);
    });
});

describe('Trash auto-purge scheduler', () => {
    it('purges only expired trashed assets/folders past retention window and reclaims quota', async () => {
        await User.create({
            username: 'trasher',
            email: 'trash@example.com',
            password: 'hash',
            userId: 'u-trash',
            usedBytes: 1000,
            quotaBytes: 5000,
        });

        const oldDate = new Date(Date.now() - 35 * 86400 * 1000);
        const recentDate = new Date(Date.now() - 2 * 86400 * 1000);

        await Asset.create([
            {
                userId: 'u-trash',
                filename: 'old.png',
                originalName: 'old.png',
                mimeType: 'image/png',
                size: 400,
                type: 'image',
                cdnUrl: 'https://cdn.example.com/cdn/u-trash/old.png',
                isTrashed: true,
                trashedAt: oldDate,
            },
            {
                userId: 'u-trash',
                filename: 'recent.png',
                originalName: 'recent.png',
                mimeType: 'image/png',
                size: 600,
                type: 'image',
                cdnUrl: 'https://cdn.example.com/cdn/u-trash/recent.png',
                isTrashed: true,
                trashedAt: recentDate,
            },
        ]);

        await Folder.create([
            { userId: 'u-trash', name: 'OldFolder', isTrashed: true, trashedAt: oldDate },
            { userId: 'u-trash', name: 'RecentFolder', isTrashed: true, trashedAt: recentDate },
        ]);

        const res = await runTrashPurge({ retentionDays: 30, batchLimit: 50 });
        assert.equal(res.purgedAssets, 1);
        assert.equal(res.purgedFolders, 1);

        const remainingAssets = await Asset.find({ userId: 'u-trash' }).lean();
        assert.equal(remainingAssets.length, 1);
        assert.equal(remainingAssets[0].filename, 'recent.png');

        const user = await User.findOne({ userId: 'u-trash' }).lean();
        assert.equal(user.usedBytes, 600);
    });
});

describe('Webhooks SSRF guard & HMAC signatures', () => {
    it('blocks private/localhost URLs and computes valid sha256 signatures', () => {
        assert.throws(() => validateWebhookUrl('http://127.0.0.1:3000/hook'), /private network/i);
        assert.throws(() => validateWebhookUrl('http://169.254.169.254/latest'), /private network/i);
        assert.equal(validateWebhookUrl('https://hooks.example.com/tarcin'), 'https://hooks.example.com/tarcin');

        const sig = signPayload('whsec_test', 1700000000, '{"event":"asset.uploaded"}');
        const expected = 'sha256=' + crypto.createHmac('sha256', 'whsec_test').update('1700000000.{"event":"asset.uploaded"}').digest('hex');
        assert.equal(sig, expected);
    });
});
