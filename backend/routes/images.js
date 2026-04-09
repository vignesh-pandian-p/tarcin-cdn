const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const User = require('../models/User');
const { updateUserUsage } = require('../utils/quotaHelper');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };

const router = express.Router();

// Dynamic storage per user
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

const fileFilter = (req, file, cb) => {
    const allowedImages = [
        'image/jpeg', 
        'image/png', 
        'image/gif', 
        'image/webp', 
        'image/svg+xml', 
        'image/bmp', 
        'image/tiff', 
        'image/x-icon', 
        'image/heic', 
        'image/heif'
    ];
    const allowedVideos = [
        'video/mp4', 
        'video/webm', 
        'video/quicktime', 
        'video/x-msvideo', 
        'video/x-ms-wmv', 
        'video/x-flv', 
        'video/x-matroska', 
        'video/3gpp', 
        'video/mpeg'
    ];
    const allowedDocs = [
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
        'application/x-gzip'
    ];
    
    if (allowedImages.includes(file.mimetype) || allowedVideos.includes(file.mimetype) || allowedDocs.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only image, video and document files (PDF/DOC/DOCX/TXT/ZIP/RAR/7Z/TAR) are allowed'), false);
    }
};

// Increased limit to 100MB for videos
const upload = multer({ 
    storage, 
    fileFilter, 
    limits: { fileSize: 200 * 1024 * 1024 } 
});

// Multer error-aware middleware wrapper
const uploadMiddleware = (req, res, next) => {
    upload.single('asset')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'File too large. Maximum size is 100 MB.' });
            }
            return res.status(400).json({ message: err.message || 'Upload error' });
        }
        next();
    });
};

router.post('/upload', authMiddleware, uploadMiddleware, workspaceAuth('Member'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No file provided' });

        const folderId = req.body.folderId || null;
        const workspaceId = req.body.workspaceId || null;
        const cdnUrl = `${process.env.CDN_BASE_URL}/${req.user.userId}/${req.file.filename}`;
        
        let type = 'image';
        if (req.file.mimetype.startsWith('video/')) {
            type = 'video';
        } else if (
            req.file.mimetype === 'application/pdf' ||
            req.file.mimetype === 'application/msword' ||
            req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            req.file.mimetype === 'application/vnd.ms-excel' ||
            req.file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
            req.file.mimetype === 'application/vnd.ms-powerpoint' ||
            req.file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
            req.file.mimetype === 'text/plain' ||
            req.file.mimetype === 'text/csv' ||
            req.file.mimetype === 'text/html' ||
            req.file.mimetype === 'application/json' ||
            req.file.mimetype === 'application/xml' ||
            req.file.mimetype === 'application/zip' ||
            req.file.mimetype === 'application/x-zip-compressed' ||
            req.file.mimetype === 'application/vnd.rar' ||
            req.file.mimetype === 'application/x-rar-compressed' ||
            req.file.mimetype === 'application/x-7z-compressed' ||
            req.file.mimetype === 'application/x-tar' ||
            req.file.mimetype === 'application/gzip' ||
            req.file.mimetype === 'application/x-gzip'
        ) {
            type = 'document';
        }

        // Specific size limit for documents (100MB)
        if (type === 'document' && req.file.size > 100 * 1024 * 1024) {
            const filePath = path.join(__dirname, '..', 'uploads', req.user.userId, req.file.filename);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            return res.status(400).json({ message: 'Document size exceeds 100MB limit' });
        }

        // STORAGE QUOTA CHECK
        const user = await User.findOne({ userId: req.user.userId });
        if (user && user.usedBytes + req.file.size > user.quotaBytes) {
            // Remove uploaded file if quota exceeded
            const filePath = path.join(__dirname, '..', 'uploads', req.user.userId, req.file.filename);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            return res.status(400).json({ message: 'Storage limit exceeded' });
        }

        const asset = new Asset({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            type,
            cdnUrl,
            folderId: folderId || null,
            workspaceId: workspaceId || null,
        });
        await asset.save();

        // INCREMENT USED STORAGE
        await updateUserUsage(req.user.userId, req.file.size, 'add');

        res.status(201).json({
            message: `${type.charAt(0).toUpperCase() + type.slice(1)} uploaded successfully`,
            image: asset, // Keeping 'image' key for frontend compatibility for now
        });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_CREATED', asset);
    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ message: err.message || 'Upload failed' });
    }
});

// GET /api/images?folderId=  (null/missing = root)
router.get('/', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const folderId = req.query.folderId;
        const workspaceId = req.query.workspaceId;
        
        const filter = {
            folderId: folderId === undefined || folderId === 'null' || folderId === '' ? null : folderId,
            isTrashed: { $ne: true }
        };
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }
        const assets = await Asset.find(filter).sort({ createdAt: -1 });
        res.json({ images: assets }); // Keeping 'images' key for frontend compatibility
    } catch (err) {
        console.error('List assets error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/images/:id — Rename asset
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const { originalName } = req.body;
        if (!originalName || !originalName.trim()) {
            return res.status(400).json({ message: 'Asset name is required' });
        }

        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        asset.originalName = originalName.trim();
        await asset.save();

        res.json({ message: 'Asset renamed', image: asset });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_UPDATED', asset);
    } catch (err) {
        console.error('Rename asset error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/images/:id/move — Move asset to another folder
router.patch('/:id/move', authMiddleware, async (req, res) => {
    try {
        const { folderId } = req.body;

        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        asset.folderId = folderId || null;
        await asset.save();

        res.json({ message: 'Asset moved', image: asset });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_UPDATED', asset);
    } catch (err) {
        console.error('Move asset error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/images/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findOne({ _id: req.params.id });
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Admin']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions to delete' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Soft delete item
        asset.isTrashed = true;
        asset.trashedAt = new Date();
        await asset.save();

        res.json({ message: 'Asset moved to trash' });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        io.to(room).emit('ASSET_DELETED', asset._id);
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
