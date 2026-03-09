const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const Image = require('../models/Image');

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
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed'), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 20 * 1024 * 1024 } });

// Multer error-aware middleware wrapper
const uploadMiddleware = (req, res, next) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ message: 'File too large. Maximum size is 10 MB.' });
            }
            return res.status(400).json({ message: err.message || 'Upload error' });
        }
        next();
    });
};

// POST /api/images/upload
router.post('/upload', authMiddleware, uploadMiddleware, async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No image file provided' });

        const folderId = req.body.folderId || null;
        const cdnUrl = `${process.env.CDN_BASE_URL}/${req.user.userId}/${req.file.filename}`;

        const image = new Image({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            cdnUrl,
            folderId: folderId || null,
        });
        await image.save();

        res.status(201).json({
            message: 'Image uploaded successfully',
            image: {
                _id: image._id,
                filename: image.filename,
                originalName: image.originalName,
                mimeType: image.mimeType,
                size: image.size,
                cdnUrl: image.cdnUrl,
                folderId: image.folderId,
                createdAt: image.createdAt,
            },
        });
    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ message: err.message || 'Upload failed' });
    }
});

// GET /api/images?folderId=  (null/missing = root)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const folderId = req.query.folderId;
        const filter = {
            userId: req.user.userId,
            folderId: folderId === undefined || folderId === 'null' || folderId === '' ? null : folderId,
        };
        const images = await Image.find(filter).sort({ createdAt: -1 });
        res.json({ images });
    } catch (err) {
        console.error('List images error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/images/:id — Rename image
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const { originalName } = req.body;
        if (!originalName || !originalName.trim()) {
            return res.status(400).json({ message: 'Image name is required' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        image.originalName = originalName.trim();
        await image.save();

        res.json({ message: 'Image renamed', image });
    } catch (err) {
        console.error('Rename image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/images/:id/move — Move image to another folder
router.patch('/:id/move', authMiddleware, async (req, res) => {
    try {
        const { folderId } = req.body;

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        image.folderId = folderId || null;
        await image.save();

        res.json({ message: 'Image moved', image });
    } catch (err) {
        console.error('Move image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/images/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        const filePath = path.join(__dirname, '..', 'uploads', image.userId, image.filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

        await Image.deleteOne({ _id: req.params.id });
        res.json({ message: 'Image deleted successfully' });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
