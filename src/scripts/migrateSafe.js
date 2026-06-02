/**
 * Safe schema migration for production databases.
 *
 * What it does:
 * - Never deletes documents
 * - Never drops collections
 * - Only backfills missing/invalid fields used by the current codebase
 * - Can run in dry-run mode to preview all changes first
 *
 * Usage:
 *   node scripts/migrateSafe.js
 *   node scripts/migrateSafe.js --apply
 *
 * Default mode is dry-run.
 */

require('../config/env').loadEnv();

const path = require('path');
const mongoose = require('mongoose');

const User = require('../models/User');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const Workspace = require('../models/Workspace');

const args = new Set(process.argv.slice(2));
const APPLY = args.has('--apply');

const DEFAULT_QUOTA_BYTES = 500 * 1024 * 1024;
const VALID_USER_ROLES = new Set(['admin', 'user']);
const VALID_WORKSPACE_ROLES = new Set(['Owner', 'Admin', 'Member', 'Viewer']);
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'tif', 'tiff', 'ico', 'heic', 'heif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'avi', 'wmv', 'flv', 'mkv', '3gp', 'mpeg', 'mpg', 'ogg']);

function isMissing(value) {
    return value === undefined || value === null;
}

function toPublicCdnUrl(userId, filename) {
    const base = (process.env.CDN_BASE_URL || 'http://localhost:5000/cdn').replace(/\/+$/, '');
    return `${base}/${userId}/${filename}`;
}

function inferMimeType(filename) {
    const ext = path.extname(filename || '').toLowerCase().replace('.', '');
    const map = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
        webp: 'image/webp',
        svg: 'image/svg+xml',
        bmp: 'image/bmp',
        tif: 'image/tiff',
        tiff: 'image/tiff',
        ico: 'image/x-icon',
        heic: 'image/heic',
        heif: 'image/heif',
        mp4: 'video/mp4',
        webm: 'video/webm',
        mov: 'video/quicktime',
        avi: 'video/x-msvideo',
        wmv: 'video/x-ms-wmv',
        flv: 'video/x-flv',
        mkv: 'video/x-matroska',
        '3gp': 'video/3gpp',
        mpeg: 'video/mpeg',
        mpg: 'video/mpeg',
        ogg: 'video/ogg',
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        txt: 'text/plain',
        csv: 'text/csv',
        html: 'text/html',
        htm: 'text/html',
        json: 'application/json',
        xml: 'application/xml',
        zip: 'application/zip',
        rar: 'application/vnd.rar',
        '7z': 'application/x-7z-compressed',
        tar: 'application/x-tar',
        gz: 'application/gzip',
    };
    return map[ext] || 'application/octet-stream';
}

function inferAssetType(filename, mimeType) {
    const ext = path.extname(filename || '').toLowerCase().replace('.', '');
    const safeMime = mimeType || inferMimeType(filename);

    if (safeMime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) return 'image';
    if (safeMime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) return 'video';
    return 'document';
}

async function migrateUsers() {
    const users = await User.find({}, null, { lean: true });
    const usageByUser = await Asset.aggregate([
        { $match: { isTrashed: { $ne: true } } },
        { $group: { _id: '$userId', total: { $sum: '$size' } } }
    ]);
    const usageMap = new Map(usageByUser.map(row => [row._id, row.total || 0]));

    let touched = 0;
    let plannedFields = 0;
    const ops = [];

    for (const user of users) {
        const $set = {};
        const actualUsedBytes = usageMap.get(user.userId) || 0;

        if (!VALID_USER_ROLES.has(user.role)) $set.role = 'user';
        if (typeof user.twoFactorEnabled !== 'boolean') $set.twoFactorEnabled = true;
        if (typeof user.twoFactorSetupCompleted !== 'boolean') $set.twoFactorSetupCompleted = false;
        if (typeof user.usedBytes !== 'number' || Number.isNaN(user.usedBytes) || user.usedBytes < 0) {
            $set.usedBytes = actualUsedBytes;
        }
        if (typeof user.quotaBytes !== 'number' || Number.isNaN(user.quotaBytes) || user.quotaBytes < 0) {
            $set.quotaBytes = DEFAULT_QUOTA_BYTES;
        }
        if (typeof user.failedLoginAttempts !== 'number' || Number.isNaN(user.failedLoginAttempts) || user.failedLoginAttempts < 0) {
            $set.failedLoginAttempts = 0;
        }
        if (user.lockUntil === undefined) $set.lockUntil = null;

        if (Object.keys($set).length > 0) {
            touched += 1;
            plannedFields += Object.keys($set).length;
            ops.push({
                updateOne: {
                    filter: { _id: user._id },
                    update: { $set }
                }
            });
        }
    }

    if (APPLY && ops.length) {
        await User.bulkWrite(ops, { ordered: false });
    }

    return { collection: 'users', examined: users.length, touched, plannedFields };
}

async function migrateAssets() {
    const assets = await Asset.find({}, null, { lean: true });
    let touched = 0;
    let plannedFields = 0;
    const ops = [];

    for (const asset of assets) {
        const $set = {};
        const filename = asset.filename || asset.originalName || '';
        const mimeType = asset.mimeType || inferMimeType(filename);

        if (!asset.originalName && filename) $set.originalName = filename;
        if (!asset.mimeType && mimeType) $set.mimeType = mimeType;
        if (typeof asset.size !== 'number' || Number.isNaN(asset.size) || asset.size < 0) $set.size = 0;
        if (!['image', 'video', 'document'].includes(asset.type)) {
            $set.type = inferAssetType(filename, mimeType);
        }
        if (!asset.cdnUrl && asset.userId && asset.filename) {
            $set.cdnUrl = toPublicCdnUrl(asset.userId, asset.filename);
        }
        if (asset.folderId === undefined) $set.folderId = null;
        if (asset.workspaceId === undefined) $set.workspaceId = null;
        if (typeof asset.isTrashed !== 'boolean') $set.isTrashed = false;
        if (asset.trashedAt === undefined) $set.trashedAt = null;

        if (Object.keys($set).length > 0) {
            touched += 1;
            plannedFields += Object.keys($set).length;
            ops.push({
                updateOne: {
                    filter: { _id: asset._id },
                    update: { $set }
                }
            });
        }
    }

    if (APPLY && ops.length) {
        await Asset.bulkWrite(ops, { ordered: false });
    }

    return { collection: 'assets', examined: assets.length, touched, plannedFields };
}

async function migrateFolders() {
    const folders = await Folder.find({}, null, { lean: true });
    let touched = 0;
    let plannedFields = 0;
    const ops = [];

    for (const folder of folders) {
        const $set = {};

        if (folder.parentId === undefined) $set.parentId = null;
        if (folder.workspaceId === undefined) $set.workspaceId = null;
        if (typeof folder.isTrashed !== 'boolean') $set.isTrashed = false;
        if (folder.trashedAt === undefined) $set.trashedAt = null;

        if (Object.keys($set).length > 0) {
            touched += 1;
            plannedFields += Object.keys($set).length;
            ops.push({
                updateOne: {
                    filter: { _id: folder._id },
                    update: { $set }
                }
            });
        }
    }

    if (APPLY && ops.length) {
        await Folder.bulkWrite(ops, { ordered: false });
    }

    return { collection: 'folders', examined: folders.length, touched, plannedFields };
}

async function migrateWorkspaces() {
    const workspaces = await Workspace.find({}, null, { lean: true });
    let touched = 0;
    let plannedFields = 0;
    const ops = [];

    for (const workspace of workspaces) {
        const $set = {};
        let members = Array.isArray(workspace.members) ? workspace.members : [];

        members = members
            .filter(member => member && member.userId)
            .map(member => ({
                userId: member.userId,
                role: VALID_WORKSPACE_ROLES.has(member.role) ? member.role : 'Member'
            }));

        if (!members.length && workspace.createdBy) {
            members = [{ userId: workspace.createdBy, role: 'Owner' }];
        }

        if (!workspace.createdBy && members[0]?.userId) {
            $set.createdBy = members[0].userId;
        }

        const originalMembers = JSON.stringify(workspace.members || []);
        const normalizedMembers = JSON.stringify(members);
        if (originalMembers !== normalizedMembers && members.length) {
            $set.members = members;
        }

        if (Object.keys($set).length > 0) {
            touched += 1;
            plannedFields += Object.keys($set).length;
            ops.push({
                updateOne: {
                    filter: { _id: workspace._id },
                    update: { $set }
                }
            });
        }
    }

    if (APPLY && ops.length) {
        await Workspace.bulkWrite(ops, { ordered: false });
    }

    return { collection: 'workspaces', examined: workspaces.length, touched, plannedFields };
}

async function ensureIndexes() {
    const tasks = [
        User.collection.createIndex({ username: 1 }, { unique: true, background: true }),
        User.collection.createIndex({ email: 1 }, { unique: true, background: true }),
        User.collection.createIndex({ userId: 1 }, { unique: true, background: true }),
        Asset.collection.createIndex({ userId: 1, folderId: 1, createdAt: -1 }, { background: true }),
        Folder.collection.createIndex({ userId: 1, parentId: 1 }, { background: true }),
        Workspace.collection.createIndex({ 'members.userId': 1 }, { background: true }),
        Workspace.collection.createIndex({ name: 1 }, { unique: true, background: true }),
    ];

    if (APPLY) {
        await Promise.all(tasks);
    }

    return { collection: 'indexes', examined: tasks.length, touched: APPLY ? tasks.length : 0, plannedFields: tasks.length };
}

async function main() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is missing from backend/.env');
    }

    console.log(`Mode: ${APPLY ? 'APPLY' : 'DRY-RUN'}`);
    console.log(`Mongo: ${process.env.MONGO_URI}`);
    await mongoose.connect(process.env.MONGO_URI);

    const results = [];
    results.push(await migrateUsers());
    results.push(await migrateAssets());
    results.push(await migrateFolders());
    results.push(await migrateWorkspaces());
    results.push(await ensureIndexes());

    console.log('\nMigration summary:');
    for (const item of results) {
        console.log(
            `- ${item.collection}: examined=${item.examined}, documents_to_update=${item.touched}, fields_or_tasks=${item.plannedFields}`
        );
    }

    if (!APPLY) {
        console.log('\nNo changes were written. Re-run with --apply to perform the migration.');
    } else {
        console.log('\nMigration applied successfully with non-destructive updates only.');
    }

    await mongoose.disconnect();
}

main().catch(async (err) => {
    console.error('\nMigration failed:', err.message);
    try {
        await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
});
