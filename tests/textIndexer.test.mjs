import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Readable } from 'node:stream';

import Asset from '../src/models/Asset.js';
import gridfsProvider from '../src/storage/GridFSProvider.js';
import textIndexer from '../src/utils/textIndexer.js';

const { isTextSearchableAsset, readAssetTextHead, MAX_INDEXED_TEXT_CHARS } = textIndexer;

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
    await Asset.deleteMany({});
});

describe('textIndexer', () => {
    it('identifies text-searchable assets and reads bounded 64 KB head from storage provider', async () => {
        assert.equal(isTextSearchableAsset({ filename: 'a.ts', originalName: 'app.ts', size: 100, type: 'code' }), true);
        assert.equal(isTextSearchableAsset({ filename: 'a.exe', originalName: 'app.exe', size: 100, type: 'binary' }), false);

        const payload = Buffer.from('A'.repeat(MAX_INDEXED_TEXT_CHARS + 500));
        const uploaded = await gridfsProvider.putStream(
            { userId: 'u-idx' },
            Readable.from(payload),
            { originalName: 'large.log', mimeType: 'text/plain' }
        );

        const asset = await Asset.create({
            userId: 'u-idx',
            filename: uploaded.filename,
            originalName: 'large.log',
            mimeType: 'text/plain',
            size: uploaded.size,
            type: 'code',
            cdnUrl: `https://cdn.example.com/cdn/u-idx/${uploaded.filename}`,
            storageProvider: 'gridfs',
            storageKey: uploaded.storageKey,
        });

        const textHead = await readAssetTextHead(asset);
        assert.ok(textHead.length <= MAX_INDEXED_TEXT_CHARS);
        assert.ok(textHead.startsWith('AAAA'));
    });
});
