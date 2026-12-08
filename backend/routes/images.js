const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const Image = require('../models/Image');

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': { label: 'JPEG', extensions: ['.jpg', '.jpeg', '.jpe'] },
    'image/png': { label: 'PNG', extensions: ['.png'] },
    'image/gif': { label: 'GIF', extensions: ['.gif'] },
    'image/webp': { label: 'WebP', extensions: ['.webp'] },
    'image/svg+xml': { label: 'SVG', extensions: ['.svg'] },
    'image/bmp': { label: 'BMP', extensions: ['.bmp'] },
};

function getUserUploadDir(userId) {
    const userFolder = path.join(__dirname, '..', 'uploads', userId);
    if (!fs.existsSync(userFolder)) fs.mkdirSync(userFolder, { recursive: true });
    return userFolder;
}

// Dynamic storage per user
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUserUploadDir(req.user.userId)),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    },
});

const replaceStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, getUserUploadDir(req.user.userId)),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `.tmp-${uuidv4()}${ext}`);
    },
});

const fileFilter = (req, file, cb) => {
    ALLOWED_IMAGE_TYPES[file.mimetype]
        ? cb(null, true)
        : cb(new Error('Only image files are allowed'), false);
};

// Strict file filter for replacement: must match the existing asset's MIME type and valid extension
const replaceFileFilter = (req, file, cb) => {
    const expectedMime = req.existingImage?.mimeType;
    const typeInfo = ALLOWED_IMAGE_TYPES[expectedMime];

    if (!typeInfo) {
        return cb(new Error(`Unsupported target image type: ${expectedMime}`), false);
    }

    if (file.mimetype !== expectedMime) {
        const receivedLabel = ALLOWED_IMAGE_TYPES[file.mimetype]?.label || file.mimetype;
        return cb(
            new Error(`File type mismatch: this asset is ${typeInfo.label} (${expectedMime}) and cannot be replaced with ${receivedLabel}.`),
            false
        );
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!typeInfo.extensions.includes(ext)) {
        return cb(
            new Error(`File extension mismatch: expected ${typeInfo.extensions.join(' or ')} for ${typeInfo.label} assets.`),
            false
        );
    }

    return cb(null, true);
};

/**
 * Verify file magic bytes on disk so spoofed extensions or MIME headers cannot bypass strict checks.
 */
async function matchesMagicBytes(filePath, mimeType) {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const maxRead = mimeType === 'image/svg+xml' ? 4096 : 16;
        const buffer = Buffer.alloc(maxRead);
        const { bytesRead } = await handle.read(buffer, 0, maxRead, 0);
        const slice = buffer.subarray(0, bytesRead);

        if (mimeType === 'image/png') {
            const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
            return bytesRead >= 8 && sig.every((b, idx) => slice[idx] === b);
        }
        if (mimeType === 'image/jpeg') {
            return bytesRead >= 3 && slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff;
        }
        if (mimeType === 'image/gif') {
            const header = slice.subarray(0, 6).toString('ascii');
            return header === 'GIF87a' || header === 'GIF89a';
        }
        if (mimeType === 'image/webp') {
            return (
                bytesRead >= 12 &&
                slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
                slice.subarray(8, 12).toString('ascii') === 'WEBP'
            );
        }
        if (mimeType === 'image/bmp') {
            return bytesRead >= 2 && slice[0] === 0x42 && slice[1] === 0x4d;
        }
        if (mimeType === 'image/svg+xml') {
            if (bytesRead === 0 || slice.includes(0)) return false;
            const text = slice
                .toString('utf8')
                .replace(/^\uFEFF/, '')
                .replace(/<!--[\s\S]*?-->/g, '')
                .trimStart();
            return /^(<\?xml[\s\S]*?\?>\s*)?(<!DOCTYPE[\s\S]*?>\s*)?<svg[\s>]/i.test(text);
        }
        return false;
    } finally {
        await handle.close();
    }
}

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE_BYTES } });
const replaceUpload = multer({
    storage: replaceStorage,
    fileFilter: replaceFileFilter,
    limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

// Multer error-aware middleware wrapper
function makeUploadMiddleware(multerInstance) {
    return (req, res, next) => {
        multerInstance.single('image')(req, res, (err) => {
            if (err) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(413).json({ message: 'File too large. Maximum size is 20 MB.' });
                }
                return res.status(400).json({ message: err.message || 'Upload error' });
            }
            next();
        });
    };
}

const uploadMiddleware = makeUploadMiddleware(upload);
const replaceUploadMiddleware = makeUploadMiddleware(replaceUpload);

// Pre-load target image and verify ownership before parsing replacement upload stream
async function loadTargetImage(req, res, next) {
    try {
        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });
        req.existingImage = image;
        next();
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).json({ message: 'Image not found' });
        }
        console.error('Load target image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
}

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
                updatedAt: image.updatedAt,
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

// PUT /api/images/:id/replace — Replace image asset in-place (keeps exact same cdnUrl, enforces strict file type match)
router.put('/:id/replace', authMiddleware, loadTargetImage, replaceUploadMiddleware, async (req, res) => {
    const tempPath = req.file?.path;
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No replacement image file provided' });
        }

        const existingImage = req.existingImage;
        const typeInfo = ALLOWED_IMAGE_TYPES[existingImage.mimeType];

        const validContent = await matchesMagicBytes(tempPath, existingImage.mimeType);
        if (!validContent) {
            return res.status(400).json({
                message: `Invalid file content: uploaded file is not a valid ${typeInfo?.label || existingImage.mimeType} image.`,
            });
        }

        const targetPath = path.join(getUserUploadDir(existingImage.userId), existingImage.filename);
        await fs.promises.rename(tempPath, targetPath);

        const keepOriginalName = req.body.keepOriginalName !== 'false';
        if (!keepOriginalName && req.file.originalname) {
            existingImage.originalName = req.file.originalname;
        }
        existingImage.size = req.file.size;
        await existingImage.save();

        res.json({
            message: 'Image replaced successfully',
            image: existingImage,
        });
    } catch (err) {
        console.error('Replace image error:', err);
        res.status(500).json({ message: err.message || 'Replace failed' });
    } finally {
        if (tempPath && fs.existsSync(tempPath)) {
            await fs.promises.unlink(tempPath).catch(() => {});
        }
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
