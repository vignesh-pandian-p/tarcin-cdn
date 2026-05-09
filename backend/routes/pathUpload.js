const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { updateUserUsage } = require('../utils/quotaHelper');

const router = express.Router();
const roleHierarchy = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const userFolder = path.join(__dirname, '..', 'uploads', req.user.userId);
        if (!fs.existsSync(userFolder)) fs.mkdirSync(userFolder, { recursive: true });
        cb(null, userFolder);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    },
});

const allowedMimeTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    'image/bmp',
    'image/tiff',
    'image/x-icon',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-ms-wmv',
    'video/x-flv',
    'video/x-matroska',
    'video/3gpp',
    'video/mpeg',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'text/html',
    'application/json',
    'application/xml',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
    'application/x-tar',
    'application/gzip',
    'application/x-gzip',
]);

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.has(file.mimetype)) return cb(null, true);
        return cb(new Error('Only image, video and document files are allowed'), false);
    },
    limits: { fileSize: 200 * 1024 * 1024 },
});

function uploadMiddleware(req, res, next) {
    upload.single('asset')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'File too large. Maximum size is 200 MB.' });
            }
            return res.status(400).json({ message: err.message || 'Upload error' });
        }
        next();
    });
}

function removeUploadedFile(req) {
    if (!req.file) return;
    const filePath = path.join(__dirname, '..', 'uploads', req.user.userId, req.file.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function detectAssetType(mimeType) {
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('image/')) return 'image';
    return 'document';
}

function getPathSegments(rawPath) {
    return String(rawPath || '')
        .split('/')
        .map(segment => decodeURIComponent(segment).trim())
        .filter(Boolean);
}

async function ensureWorkspaceMember(workspaceId, userId) {
    if (!workspaceId || workspaceId === 'null' || workspaceId === 'undefined') return null;

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
        const err = new Error('Workspace not found');
        err.status = 404;
        throw err;
    }

    const member = workspace.members.find(m => m.userId === userId);
    if (!member || roleHierarchy[member.role] < roleHierarchy.Member) {
        const err = new Error('Insufficient workspace permissions');
        err.status = 403;
        throw err;
    }

    return workspace._id;
}

async function resolveFolderPath({ segments, userId, workspaceId }) {
    let parentId = null;
    let folder = null;

    for (const name of segments) {
        const filter = {
            name,
            parentId,
            isTrashed: { $ne: true },
        };

        if (workspaceId) {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = userId;
            filter.workspaceId = null;
        }

        folder = await Folder.findOne(filter);
        if (!folder) {
            const err = new Error(`Folder path not found: ${segments.join('/')}`);
            err.status = 404;
            throw err;
        }

        parentId = folder._id;
    }

    return folder;
}

router.post(/^\/(.*)$/, authMiddleware, uploadMiddleware, async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No file provided' });

        const segments = getPathSegments(req.params[0]);
        if (segments.length === 0) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Folder path is required' });
        }

        const workspaceId = await ensureWorkspaceMember(req.body.workspaceId || req.query.workspaceId, req.user.userId);
        const folder = await resolveFolderPath({ segments, userId: req.user.userId, workspaceId });

        const type = detectAssetType(req.file.mimetype);
        if (type === 'document' && req.file.size > 100 * 1024 * 1024) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Document size exceeds 100MB limit' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (user && user.usedBytes + req.file.size > user.quotaBytes) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Storage limit exceeded' });
        }

        const cdnUrl = `${process.env.CDN_BASE_URL}/${req.user.userId}/${req.file.filename}`;
        const asset = new Asset({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            type,
            cdnUrl,
            folderId: folder._id,
            workspaceId: workspaceId || null,
        });
        await asset.save();

        await updateUserUsage(req.user.userId, req.file.size, 'add');

        res.status(201).json({
            message: 'Asset uploaded successfully',
            folder,
            image: asset,
        });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_CREATED', asset);
    } catch (err) {
        removeUploadedFile(req);
        console.error('Path upload error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Upload failed' });
    }
});

module.exports = router;
