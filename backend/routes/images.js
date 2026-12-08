const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const Image = require('../models/Image');
const Folder = require('../models/Folder');
const {
    ALLOWED_IMAGE_TYPES,
    resolveSafePath,
    matchesMagicBytes,
    sanitizeSvgFile,
} = require('../utils/fileSecurity');

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

function getUserUploadDir(userId) {
    const userFolder = resolveSafePath(UPLOADS_ROOT, String(userId));
    if (!fs.existsSync(userFolder)) fs.mkdirSync(userFolder, { recursive: true });
    return userFolder;
}

// Dynamic storage per user
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            cb(null, getUserUploadDir(req.user.userId));
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        cb(null, `${uuidv4()}${ext}`);
    },
});

const replaceStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            cb(null, getUserUploadDir(req.user.userId));
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        cb(null, `.tmp-${uuidv4()}${ext}`);
    },
});

const fileFilter = (req, file, cb) => {
    const typeInfo = ALLOWED_IMAGE_TYPES[file.mimetype];
    if (!typeInfo) {
        return cb(new Error('Only image files are allowed'), false);
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!typeInfo.extensions.includes(ext)) {
        return cb(
            new Error(`File extension mismatch: expected ${typeInfo.extensions.join(' or ')} for ${typeInfo.label} files.`),
            false
        );
    }
    return cb(null, true);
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

async function verifyAndSanitizeUploadedFile(filePath, mimeType, originalSize) {
    const typeInfo = ALLOWED_IMAGE_TYPES[mimeType];
    const validContent = await matchesMagicBytes(filePath, mimeType);
    if (!validContent) {
        return {
            ok: false,
            message: `Invalid file content: uploaded file is not a valid ${typeInfo?.label || mimeType} image.`,
        };
    }

    if (mimeType === 'image/svg+xml') {
        const sanitizedSize = await sanitizeSvgFile(filePath);
        if (sanitizedSize === null) {
            return { ok: false, message: 'Invalid SVG file content.' };
        }
        return { ok: true, size: sanitizedSize };
    }

    return { ok: true, size: originalSize };
}

async function resolveOwnedFolderId(rawFolderId, userId) {
    if (rawFolderId === undefined || rawFolderId === null || rawFolderId === '' || rawFolderId === 'null') {
        return { folderId: null };
    }
    if (!mongoose.Types.ObjectId.isValid(rawFolderId)) {
        return { status: 400, message: 'Invalid folderId' };
    }
    const folder = await Folder.findOne({ _id: rawFolderId, userId }).select('_id');
    if (!folder) {
        return { status: 404, message: 'Target folder not found' };
    }
    return { folderId: folder._id };
}

async function unlinkIfExists(filePath) {
    if (filePath && fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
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
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ message: 'Image not found' });
    }
    try {
        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });
        req.existingImage = image;
        next();
    } catch (err) {
        console.error('Load target image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
}

// POST /api/images/upload
router.post('/upload', authMiddleware, uploadMiddleware, async (req, res) => {
    const uploadedPath = req.file?.path;
    let saved = false;
    try {
        if (!req.file) return res.status(400).json({ message: 'No image file provided' });

        const folderCheck = await resolveOwnedFolderId(req.body.folderId, req.user.userId);
        if (folderCheck.status) {
            return res.status(folderCheck.status).json({ message: folderCheck.message });
        }

        const verified = await verifyAndSanitizeUploadedFile(uploadedPath, req.file.mimetype, req.file.size);
        if (!verified.ok) {
            return res.status(400).json({ message: verified.message });
        }

        const cdnUrl = `${process.env.CDN_BASE_URL}/${req.user.userId}/${req.file.filename}`;

        const image = new Image({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: verified.size,
            cdnUrl,
            folderId: folderCheck.folderId,
        });
        await image.save();
        saved = true;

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
    } finally {
        if (!saved) {
            await unlinkIfExists(uploadedPath);
        }
    }
});

// GET /api/images?folderId=  (null/missing = root)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const rawFolderId = req.query.folderId;
        const isRoot = rawFolderId === undefined || rawFolderId === 'null' || rawFolderId === '';
        if (!isRoot && !mongoose.Types.ObjectId.isValid(rawFolderId)) {
            return res.status(400).json({ message: 'Invalid folderId' });
        }

        const filter = {
            userId: req.user.userId,
            folderId: isRoot ? null : rawFolderId,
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
        const verified = await verifyAndSanitizeUploadedFile(tempPath, existingImage.mimeType, req.file.size);
        if (!verified.ok) {
            return res.status(400).json({ message: verified.message });
        }

        const targetPath = resolveSafePath(getUserUploadDir(existingImage.userId), existingImage.filename);
        await fs.promises.rename(tempPath, targetPath);

        const keepOriginalName = req.body.keepOriginalName !== 'false';
        if (!keepOriginalName && req.file.originalname) {
            existingImage.originalName = req.file.originalname;
        }
        existingImage.size = verified.size;
        await existingImage.save();

        res.json({
            message: 'Image replaced successfully',
            image: existingImage,
        });
    } catch (err) {
        console.error('Replace image error:', err);
        res.status(500).json({ message: err.message || 'Replace failed' });
    } finally {
        await unlinkIfExists(tempPath);
    }
});

// PATCH /api/images/:id — Rename image
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }
        const { originalName } = req.body;
        if (!originalName || !String(originalName).trim()) {
            return res.status(400).json({ message: 'Image name is required' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        image.originalName = String(originalName).trim();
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
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        const folderCheck = await resolveOwnedFolderId(req.body.folderId, req.user.userId);
        if (folderCheck.status) {
            return res.status(folderCheck.status).json({ message: folderCheck.message });
        }

        image.folderId = folderCheck.folderId;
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
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        const filePath = resolveSafePath(UPLOADS_ROOT, String(image.userId), String(image.filename));
        await unlinkIfExists(filePath);

        await Image.deleteOne({ _id: req.params.id });
        res.json({ message: 'Image deleted successfully' });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
