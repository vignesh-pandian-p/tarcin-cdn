const express = require('express');

const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const Workspace = require('../models/Workspace');
const {
    assetUploadMiddleware,
    cleanupUploadedGridFS,
    replaceAssetContent,
} = require('../utils/assetReplace');

const router = express.Router();
const roleHierarchy = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };

function getPathSegments(rawPath) {
    return String(rawPath || '')
        .split('/')
        .map(segment => decodeURIComponent(segment).trim())
        .filter(Boolean);
}

function contextFilter({ userId, workspaceId }) {
    if (workspaceId) return { workspaceId };
    return { userId, workspaceId: null };
}

async function ensureWorkspaceRole(workspaceId, userId, requiredRole) {
    if (!workspaceId || workspaceId === 'null' || workspaceId === 'undefined') return null;

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
        const err = new Error('Workspace not found');
        err.status = 404;
        throw err;
    }

    const member = workspace.members.find(m => m.userId === userId);
    if (!member || roleHierarchy[member.role] < roleHierarchy[requiredRole]) {
        const err = new Error(`Insufficient workspace permissions. Requires ${requiredRole}.`);
        err.status = 403;
        throw err;
    }

    return workspace._id;
}

async function resolveFolderPath({ segments, userId, workspaceId }) {
    if (segments.length === 0) return null;

    let parentId = null;
    let folder = null;

    for (const name of segments) {
        folder = await Folder.findOne({
            ...contextFilter({ userId, workspaceId }),
            name,
            parentId,
            isTrashed: { $ne: true },
        });

        if (!folder) {
            const err = new Error(`Folder path not found: ${segments.join('/')}`);
            err.status = 404;
            throw err;
        }

        parentId = folder._id;
    }

    return folder;
}

async function findAssetByPath({ rawPath, userId, workspaceId }) {
    const segments = getPathSegments(rawPath);
    if (segments.length === 0) {
        const err = new Error('File path is required');
        err.status = 400;
        throw err;
    }

    const originalName = segments[segments.length - 1];
    const folder = await resolveFolderPath({
        segments: segments.slice(0, -1),
        userId,
        workspaceId,
    });

    const matches = await Asset.find({
        ...contextFilter({ userId, workspaceId }),
        folderId: folder?._id || null,
        originalName,
        isTrashed: { $ne: true },
    }).sort({ createdAt: -1 });

    if (matches.length === 0) {
        const err = new Error(`File not found: ${segments.join('/')}`);
        err.status = 404;
        throw err;
    }

    if (matches.length > 1) {
        const err = new Error(`Multiple files named "${originalName}" found in this folder. Use the asset ID API for this duplicate name.`);
        err.status = 409;
        err.matches = matches.map(asset => ({
            _id: asset._id,
            originalName: asset.originalName,
            cdnUrl: asset.cdnUrl,
            createdAt: asset.createdAt,
        }));
        throw err;
    }

    return { asset: matches[0], folder };
}

function assetUrls(asset) {
    const previewUrl = asset.cdnUrl.replace('/cdn/', '/cdn-info/');
    const downloadUrl = asset.cdnUrl.replace('/cdn/', '/api/download/');
    return { previewUrl, downloadUrl };
}

// GET /api/by-path/folders/:folder/path — List folders and files in a path.
router.get(/^\/folders\/?(.*)$/, authMiddleware, async (req, res) => {
    try {
        const workspaceId = await ensureWorkspaceRole(req.query.workspaceId, req.user.userId, 'Viewer');
        const folder = await resolveFolderPath({
            segments: getPathSegments(req.params[0]),
            userId: req.user.userId,
            workspaceId,
        });
        const folderId = folder?._id || null;
        const filter = {
            ...contextFilter({ userId: req.user.userId, workspaceId }),
            folderId,
            isTrashed: { $ne: true },
        };
        const folders = await Folder.find({
            ...contextFilter({ userId: req.user.userId, workspaceId }),
            parentId: folderId,
            isTrashed: { $ne: true },
        })
            .sort({ name: 1 })
            .collation({ locale: 'en', numericOrdering: true, strength: 2 });
        const images = await Asset.find(filter).sort({ createdAt: -1 });

        res.json({ folder, folders, images });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message, matches: err.matches });
    }
});

// GET /api/by-path/assets/:folder/path/file.ext — Get one file by path.
router.get(/^\/assets\/(.*)$/, authMiddleware, async (req, res) => {
    try {
        const workspaceId = await ensureWorkspaceRole(req.query.workspaceId, req.user.userId, 'Viewer');
        const { asset, folder } = await findAssetByPath({
            rawPath: req.params[0],
            userId: req.user.userId,
            workspaceId,
        });

        res.json({ asset, folder, ...assetUrls(asset) });
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message, matches: err.matches });
    }
});

// PATCH /api/by-path/assets/:folder/path/file.ext — Rename one file by path.
router.patch(/^\/assets\/(.*)$/, authMiddleware, async (req, res) => {
    try {
        const { originalName } = req.body;
        if (!originalName || !originalName.trim()) {
            return res.status(400).json({ message: 'New file name is required' });
        }

        const workspaceId = await ensureWorkspaceRole(req.query.workspaceId, req.user.userId, 'Member');
        const { asset, folder } = await findAssetByPath({
            rawPath: req.params[0],
            userId: req.user.userId,
            workspaceId,
        });

        asset.originalName = originalName.trim();
        await asset.save();

        res.json({ message: 'Asset renamed', asset, folder, ...assetUrls(asset) });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_UPDATED', asset);
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message, matches: err.matches });
    }
});

// PUT /api/by-path/assets/:folder/path/file.ext — Replace file content by path while keeping cdnUrl constant.
router.put(/^\/assets\/(.*)$/, authMiddleware, assetUploadMiddleware, async (req, res) => {
    try {
        const workspaceId = await ensureWorkspaceRole(
            req.body?.workspaceId || req.query.workspaceId,
            req.user.userId,
            'Member'
        );
        const { asset, folder } = await findAssetByPath({
            rawPath: req.params[0],
            userId: req.user.userId,
            workspaceId,
        });

        const updatedAsset = await replaceAssetContent({
            asset,
            file: req.file,
            actorUser: req.user,
            requestedOriginalName: req.body?.originalName,
            req,
        });

        res.json({
            message: 'Asset updated successfully',
            asset: updatedAsset,
            image: updatedAsset,
            folder,
            ...assetUrls(updatedAsset),
        });
    } catch (err) {
        await cleanupUploadedGridFS(req.file);
        res.status(err.status || 500).json({ message: err.message || 'Replace failed', matches: err.matches });
    }
});

// DELETE /api/by-path/assets/:folder/path/file.ext — Move one file by path to trash.
router.delete(/^\/assets\/(.*)$/, authMiddleware, async (req, res) => {
    try {
        const workspaceId = await ensureWorkspaceRole(req.query.workspaceId, req.user.userId, 'Admin');
        const { asset } = await findAssetByPath({
            rawPath: req.params[0],
            userId: req.user.userId,
            workspaceId,
        });

        asset.isTrashed = true;
        asset.trashedAt = new Date();
        await asset.save();

        res.json({ message: 'Asset moved to trash', assetId: asset._id });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_DELETED', asset._id);
    } catch (err) {
        res.status(err.status || 500).json({ message: err.message, matches: err.matches });
    }
});

module.exports = router;
