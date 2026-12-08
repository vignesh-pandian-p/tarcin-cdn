const path = require('path');
const Asset = require('../models/Asset');
const { resolveAssetProvider } = require('../storage');

const TEXT_SEARCHABLE_MIME_TYPES = new Set([
    'application/json',
    'application/xml',
    'application/javascript',
    'application/x-sh',
]);

const TEXT_SEARCHABLE_EXTENSIONS = new Set([
    'txt', 'md', 'mdx', 'json', 'xml', 'csv', 'html', 'htm', 'css', 'scss',
    'sass', 'less', 'js', 'ts', 'jsx', 'tsx', 'py', 'java', 'c', 'cpp', 'cs',
    'go', 'rb', 'php', 'swift', 'kt', 'rs', 'r', 'lua', 'pl', 'scala', 'sql',
    'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd', 'yml', 'yaml', 'toml',
    'ini', 'cfg', 'env', 'dockerfile', 'makefile', 'gradle', 'cmake', 'tf',
    'hcl', 'dart', 'vue', 'svelte', 'graphql', 'proto',
]);

const MAX_CONTENT_SEARCH_BYTES = 2 * 1024 * 1024;
const MAX_INDEXED_TEXT_CHARS = 64 * 1024;

function isTextSearchableAsset(asset) {
    if (!asset?.filename || !asset?.size || asset.size > MAX_CONTENT_SEARCH_BYTES) return false;
    if (asset.type === 'code') return true;
    if (asset.mimeType?.startsWith('text/')) return true;
    if (TEXT_SEARCHABLE_MIME_TYPES.has(asset.mimeType)) return true;

    const ext = path.extname(asset.originalName || '').slice(1).toLowerCase();
    return TEXT_SEARCHABLE_EXTENSIONS.has(ext);
}

async function readAssetTextHead(asset, maxBytes = MAX_INDEXED_TEXT_CHARS) {
    const { provider, storageConfig } = await resolveAssetProvider(asset);
    const stream = await provider.getReadStream(asset, null, storageConfig);

    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        let done = false;

        stream.on('data', (chunk) => {
            if (done) return;
            const remaining = maxBytes - total;
            if (chunk.length > remaining) {
                chunks.push(chunk.subarray(0, remaining));
                total += remaining;
                done = true;
                if (typeof stream.destroy === 'function') stream.destroy();
                resolve(Buffer.concat(chunks).toString('utf8'));
            } else {
                chunks.push(chunk);
                total += chunk.length;
            }
        });
        stream.on('end', () => {
            if (!done) resolve(Buffer.concat(chunks).toString('utf8'));
        });
        stream.on('close', () => {
            if (!done) resolve(Buffer.concat(chunks).toString('utf8'));
        });
        stream.on('error', (err) => {
            if (!done) reject(err);
        });
    });
}

/**
 * Extract bounded searchText and persist on Asset in the background.
 */
function indexAssetSearchTextAsync(asset) {
    if (!asset || !isTextSearchableAsset(asset)) return;
    setImmediate(async () => {
        try {
            const text = await readAssetTextHead(asset);
            const normalized = text.slice(0, MAX_INDEXED_TEXT_CHARS);
            await Asset.updateOne({ _id: asset._id }, { $set: { searchText: normalized } });
        } catch (err) {
            console.warn(`[searchIndex] Could not index ${asset.filename}:`, err.message);
        }
    });
}

module.exports = {
    isTextSearchableAsset,
    readAssetTextHead,
    indexAssetSearchTextAsync,
    MAX_INDEXED_TEXT_CHARS,
};
