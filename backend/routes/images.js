const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const Image = require('../models/Image');
const Folder = require('../models/Folder');
const AssetVersion = require('../models/AssetVersion');
const {
    ALLOWED_FILE_TYPES,
    normalizeUploadMime,
    sanitizeOriginalFilename,
    resolveSafePath,
    matchesMagicBytes,
    sanitizeSvgFile,
} = require('../utils/fileSecurity');
const { reserveUserQuota, releaseUserQuota } = require('../utils/quotaHelper');
const { hardDeleteImageDoc, releaseQuotaSafely } = require('../utils/trashHelper');
const {
    invalidateTransformCache,
    isConvertibleImageMime,
    convertImageToTargetFormat,
} = require('../utils/imageTransform');

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

function getUserUploadDir(userId) {
    const userFolder = resolveSafePath(UPLOADS_ROOT, String(userId));
    if (!fs.existsSync(userFolder)) fs.mkdirSync(userFolder, { recursive: true });
    return userFolder;
}

function getUserVersionsDir(userId) {
    const verDir = resolveSafePath(getUserUploadDir(userId), '.versions');
    if (!fs.existsSync(verDir)) fs.mkdirSync(verDir, { recursive: true });
    return verDir;
}

async function archiveLiveAssetAsVersion(existingImage, note = '') {
    const livePath = resolveSafePath(getUserUploadDir(existingImage.userId), existingImage.filename);
    if (!fs.existsSync(livePath)) return null;

    const latest = await AssetVersion.findOne({ assetId: existingImage._id })
        .sort({ versionNumber: -1 })
        .select('versionNumber')
        .lean();
    const nextVersion = (latest?.versionNumber || 0) + 1;
    const ext = path.extname(existingImage.filename || '');
    const verFilename = `${existingImage._id}-v${nextVersion}-${uuidv4().slice(0, 8)}${ext}`;
    const verPath = resolveSafePath(getUserVersionsDir(existingImage.userId), verFilename);

    await fs.promises.copyFile(livePath, verPath);

    try {
        return await AssetVersion.create({
            assetId: existingImage._id,
            userId: existingImage.userId,
            versionNumber: nextVersion,
            filename: verFilename,
            originalName: existingImage.originalName,
            mimeType: existingImage.mimeType,
            size: existingImage.size,
            note,
        });
    } catch (err) {
        await unlinkIfExists(verPath);
        throw err;
    }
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
    const normalizedMime = normalizeUploadMime(file.mimetype, file.originalname);
    const typeInfo = ALLOWED_FILE_TYPES[normalizedMime];
    if (!typeInfo) {
        return cb(new Error('Unsupported file type. Allowed: Images, PDF, Docs, Videos, and Audio.'), false);
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!typeInfo.extensions.includes(ext)) {
        return cb(
            new Error(`File extension mismatch: expected ${typeInfo.extensions.join(' or ')} for ${typeInfo.label} files.`),
            false
        );
    }
    file.normalizedMimeType = normalizedMime;
    return cb(null, true);
};

// Replace filter: requires exact MIME match, except PNG/JPEG/WebP which auto-convert to match source asset
const replaceFileFilter = (req, file, cb) => {
    const expectedMime = normalizeUploadMime(req.existingImage?.mimeType, req.existingImage?.originalName);
    const incomingMime = normalizeUploadMime(file.mimetype, file.originalname);
    const typeInfo = ALLOWED_FILE_TYPES[expectedMime];
    const incomingTypeInfo = ALLOWED_FILE_TYPES[incomingMime];

    if (!typeInfo) {
        return cb(new Error(`Unsupported target asset type: ${expectedMime}`), false);
    }

    const sameType = incomingMime === expectedMime;
    const canAutoConvert = isConvertibleImageMime(expectedMime) && isConvertibleImageMime(incomingMime);

    if (!sameType && !canAutoConvert) {
        const receivedLabel = incomingTypeInfo?.label || incomingMime;
        return cb(
            new Error(`File type mismatch: this asset is ${typeInfo.label} (${expectedMime}) and cannot be replaced with ${receivedLabel}.`),
            false
        );
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!incomingTypeInfo?.extensions.includes(ext)) {
        return cb(
            new Error(`File extension mismatch: expected ${incomingTypeInfo?.extensions.join(' or ') || expectedMime} for ${incomingTypeInfo?.label || incomingMime} assets.`),
            false
        );
    }

    file.normalizedMimeType = incomingMime;
    return cb(null, true);
};

async function verifyAndSanitizeUploadedFile(filePath, mimeType, originalSize) {
    const typeInfo = ALLOWED_FILE_TYPES[mimeType];
    const validContent = await matchesMagicBytes(filePath, mimeType);
    if (!validContent) {
        return {
            ok: false,
            message: `Invalid file content: uploaded file is not a valid ${typeInfo?.label || mimeType} file.`,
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
    if (typeof rawFolderId !== 'string' || !mongoose.Types.ObjectId.isValid(rawFolderId)) {
        return { status: 400, message: 'Invalid folderId' };
    }
    const folder = await Folder.findOne({ _id: rawFolderId, userId, isTrashed: { $ne: true } }).select('_id');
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
                    return res.status(413).json({ message: 'File too large. Maximum size is 50 MB.' });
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
        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: { $ne: true } });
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
        if (!req.file) return res.status(400).json({ message: 'No file provided' });

        const folderCheck = await resolveOwnedFolderId(req.body.folderId, req.user.userId);
        if (folderCheck.status) {
            return res.status(folderCheck.status).json({ message: folderCheck.message });
        }

        const effectiveMime = req.file.normalizedMimeType || normalizeUploadMime(req.file.mimetype, req.file.originalname);
        const typeInfo = ALLOWED_FILE_TYPES[effectiveMime];

        const verified = await verifyAndSanitizeUploadedFile(uploadedPath, effectiveMime, req.file.size);
        if (!verified.ok) {
            return res.status(400).json({ message: verified.message });
        }

        const quotaResult = await reserveUserQuota(req.user.userId, verified.size);
        if (!quotaResult.ok) {
            return res.status(413).json({
                message: 'Storage quota exceeded. Delete unused files or ask an admin to increase your quota.',
                quota: { usedBytes: quotaResult.usedBytes, quotaBytes: quotaResult.quotaBytes },
            });
        }

        const cdnBase = String(process.env.CDN_BASE_URL || '').replace(/\/+$/, '');
        const cdnUrl = `${cdnBase}/${req.user.userId}/${req.file.filename}`;
        const safeOriginalName = sanitizeOriginalFilename(req.file.originalname);

        const image = new Image({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: safeOriginalName,
            mimeType: effectiveMime,
            assetType: typeInfo?.category || 'image',
            size: verified.size,
            cdnUrl,
            folderId: folderCheck.folderId,
        });
        try {
            await image.save();
        } catch (saveErr) {
            await releaseUserQuota(req.user.userId, verified.size).catch(() => {});
            throw saveErr;
        }
        saved = true;

        res.status(201).json({
            message: 'Asset uploaded successfully',
            image: {
                _id: image._id,
                filename: image.filename,
                originalName: image.originalName,
                mimeType: image.mimeType,
                assetType: image.assetType,
                size: image.size,
                cdnUrl: image.cdnUrl,
                folderId: image.folderId,
                createdAt: image.createdAt,
                updatedAt: image.updatedAt,
            },
            quota: {
                usedBytes: quotaResult.usedBytes,
                quotaBytes: quotaResult.quotaBytes,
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

// GET /api/images/public/:id — Public share metadata for non-trashed images
router.get('/public/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }
        const image = await Image.findOne({
            _id: req.params.id,
            isTrashed: { $ne: true },
        })
            .select('_id originalName mimeType assetType size cdnUrl createdAt updatedAt')
            .lean();

        if (!image) return res.status(404).json({ message: 'Image not found' });
        res.json({ image });
    } catch (err) {
        console.error('Public image lookup error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/images?folderId=  or  ?recent=true
router.get('/', authMiddleware, async (req, res) => {
    try {
        if (req.query.recent === 'true') {
            const images = await Image.find({
                userId: req.user.userId,
                isTrashed: { $ne: true },
            })
                .sort({ updatedAt: -1, createdAt: -1 })
                .limit(48)
                .lean();
            return res.json({ images });
        }

        const rawFolderId = req.query.folderId;
        const isRoot = rawFolderId === undefined || rawFolderId === 'null' || rawFolderId === '';
        if (!isRoot && (typeof rawFolderId !== 'string' || !mongoose.Types.ObjectId.isValid(rawFolderId))) {
            return res.status(400).json({ message: 'Invalid folderId' });
        }

        const filter = {
            userId: req.user.userId,
            folderId: isRoot ? null : rawFolderId,
            isTrashed: { $ne: true },
        };
        const images = await Image.find(filter).sort({ createdAt: -1 }).lean();
        res.json({ images });
    } catch (err) {
        console.error('List images error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PUT /api/images/:id/replace — Replace image asset in-place (keeps exact same cdnUrl, archives previous version)
router.put('/:id/replace', authMiddleware, loadTargetImage, replaceUploadMiddleware, async (req, res) => {
    const tempPath = req.file?.path;
    let convertedTempPath = null;
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No replacement image file provided' });
        }

        const existingImage = req.existingImage;
        const targetMime = normalizeUploadMime(existingImage.mimeType, existingImage.originalName);
        const incomingMime = req.file.normalizedMimeType || normalizeUploadMime(req.file.mimetype, req.file.originalname);

        // Verify uploaded file bytes against its incoming format BEFORE any conversion
        const verified = await verifyAndSanitizeUploadedFile(tempPath, incomingMime, req.file.size);
        if (!verified.ok) {
            return res.status(400).json({ message: verified.message });
        }

        let finalUploadPath = tempPath;
        let finalSize = verified.size;
        let convertedInfo = null;

        // Internally convert PNG / JPEG / WebP into the existing source asset's format
        if (incomingMime !== targetMime) {
            if (!isConvertibleImageMime(targetMime) || !isConvertibleImageMime(incomingMime)) {
                return res.status(400).json({
                    message: `File type mismatch: cannot convert ${incomingMime} to ${targetMime}.`,
                });
            }

            const targetTypeInfo = ALLOWED_FILE_TYPES[targetMime];
            const incomingTypeInfo = ALLOWED_FILE_TYPES[incomingMime];
            const targetExt = targetTypeInfo?.extensions?.[0] || path.extname(existingImage.filename) || '.bin';
            convertedTempPath = resolveSafePath(getUserUploadDir(existingImage.userId), `.tmp-conv-${uuidv4()}${targetExt}`);

            finalSize = await convertImageToTargetFormat(tempPath, targetMime, convertedTempPath);
            const validOutput = await matchesMagicBytes(convertedTempPath, targetMime);
            if (!validOutput) {
                return res.status(500).json({ message: 'Converted image failed validation check' });
            }

            finalUploadPath = convertedTempPath;
            convertedInfo = {
                fromMimeType: incomingMime,
                fromLabel: incomingTypeInfo?.label || incomingMime,
                toMimeType: targetMime,
                toLabel: targetTypeInfo?.label || targetMime,
            };
        }

        // Archive keeps previous file on disk, so replacement needs quota for the final stored file size
        const targetPath = resolveSafePath(getUserUploadDir(existingImage.userId), existingImage.filename);
        const liveExists = fs.existsSync(targetPath);
        const requiredDelta = liveExists ? finalSize : Math.max(0, finalSize - (existingImage.size || 0));
        let quotaInfo = null;

        if (requiredDelta > 0) {
            const quotaResult = await reserveUserQuota(existingImage.userId, requiredDelta);
            if (!quotaResult.ok) {
                return res.status(413).json({
                    message: 'Storage quota exceeded. Delete unused files or old versions to free space.',
                    quota: { usedBytes: quotaResult.usedBytes, quotaBytes: quotaResult.quotaBytes },
                });
            }
            quotaInfo = { usedBytes: quotaResult.usedBytes, quotaBytes: quotaResult.quotaBytes };
        }

        const versionNote = convertedInfo
            ? `Replaced via dashboard (converted ${convertedInfo.fromLabel} → ${convertedInfo.toLabel})`
            : 'Replaced via dashboard';
        await archiveLiveAssetAsVersion(existingImage, versionNote);
        await fs.promises.rename(finalUploadPath, targetPath);
        await invalidateTransformCache(UPLOADS_ROOT, existingImage.userId, existingImage.filename);

        const keepOriginalName = req.body.keepOriginalName !== 'false';
        if (!keepOriginalName && req.file.originalname) {
            const safeIncomingName = sanitizeOriginalFilename(req.file.originalname);
            if (convertedInfo) {
                const baseName = path.basename(safeIncomingName, path.extname(safeIncomingName)) || 'asset';
                const sourceExt =
                    path.extname(existingImage.originalName || existingImage.filename) ||
                    ALLOWED_FILE_TYPES[targetMime]?.extensions?.[0] ||
                    '';
                existingImage.originalName = sanitizeOriginalFilename(`${baseName}${sourceExt}`);
            } else {
                existingImage.originalName = safeIncomingName;
            }
        }
        existingImage.size = finalSize;
        await existingImage.save();

        if (!quotaInfo) {
            quotaInfo = await releaseUserQuota(existingImage.userId, 0);
        }

        res.json({
            message: convertedInfo
                ? `Asset replaced & converted (${convertedInfo.fromLabel} → ${convertedInfo.toLabel})`
                : 'Image replaced successfully',
            image: existingImage,
            quota: quotaInfo,
            converted: convertedInfo,
        });
    } catch (err) {
        console.error('Replace image error:', err);
        res.status(500).json({ message: err.message || 'Replace failed' });
    } finally {
        await unlinkIfExists(tempPath);
        await unlinkIfExists(convertedTempPath);
    }
});

// GET /api/images/:id/versions — List archived versions for an image
router.get('/:id/versions', authMiddleware, loadTargetImage, async (req, res) => {
    try {
        const versions = await AssetVersion.find({
            assetId: req.existingImage._id,
            userId: req.user.userId,
        })
            .sort({ versionNumber: -1 })
            .lean();
        res.json({ versions });
    } catch (err) {
        console.error('List versions error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/:id/versions/:versionId/restore — Restore an archived version to live URL
router.post('/:id/versions/:versionId/restore', authMiddleware, loadTargetImage, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.versionId)) {
            return res.status(404).json({ message: 'Version not found' });
        }

        const existingImage = req.existingImage;
        const ver = await AssetVersion.findOne({
            _id: req.params.versionId,
            assetId: existingImage._id,
            userId: req.user.userId,
        });
        if (!ver) return res.status(404).json({ message: 'Version not found' });

        const verPath = resolveSafePath(getUserVersionsDir(existingImage.userId), ver.filename);
        if (!fs.existsSync(verPath)) {
            return res.status(404).json({ message: 'Archived version file missing on disk' });
        }

        // Archive current live file, then swap the restored version into place (net quota change = 0)
        await archiveLiveAssetAsVersion(existingImage, `Archived before restoring v${ver.versionNumber}`);
        const livePath = resolveSafePath(getUserUploadDir(existingImage.userId), existingImage.filename);
        await fs.promises.rename(verPath, livePath);
        await invalidateTransformCache(UPLOADS_ROOT, existingImage.userId, existingImage.filename);

        existingImage.size = ver.size;
        existingImage.originalName = ver.originalName;
        await existingImage.save();

        await AssetVersion.deleteOne({ _id: ver._id });

        res.json({
            message: `Restored version v${ver.versionNumber}`,
            image: existingImage,
        });
    } catch (err) {
        console.error('Restore version error:', err);
        res.status(500).json({ message: 'Failed to restore version' });
    }
});

// DELETE /api/images/:id/versions/:versionId — Delete an archived version and free its quota
router.delete('/:id/versions/:versionId', authMiddleware, loadTargetImage, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.versionId)) {
            return res.status(404).json({ message: 'Version not found' });
        }

        const ver = await AssetVersion.findOne({
            _id: req.params.versionId,
            assetId: req.existingImage._id,
            userId: req.user.userId,
        });
        if (!ver) return res.status(404).json({ message: 'Version not found' });

        const verPath = resolveSafePath(getUserVersionsDir(req.existingImage.userId), ver.filename);
        await unlinkIfExists(verPath);
        await AssetVersion.deleteOne({ _id: ver._id });

        const quota = await releaseQuotaSafely(req.user.userId, ver.size || 0);
        res.json({ message: `Removed version v${ver.versionNumber}`, quota });
    } catch (err) {
        console.error('Delete version error:', err);
        res.status(500).json({ message: 'Failed to delete version' });
    }
});

// PATCH /api/images/:id — Rename image
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }
        const { originalName } = req.body;
        if (typeof originalName !== 'string' || !originalName.trim()) {
            return res.status(400).json({ message: 'Image name is required' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: { $ne: true } });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        image.originalName = sanitizeOriginalFilename(originalName);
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

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: { $ne: true } });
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

// DELETE /api/images/:id — soft delete to Trash by default (?permanent=true for immediate purge)
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Image not found' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!image) return res.status(404).json({ message: 'Image not found' });

        if (req.query.permanent === 'true') {
            const freedBytes = await hardDeleteImageDoc(image);
            const quota = await releaseQuotaSafely(image.userId, freedBytes);
            return res.json({ message: 'Image permanently deleted', quota });
        }

        if (!image.isTrashed) {
            image.isTrashed = true;
            image.trashedAt = new Date();
            await image.save();
        }
        res.json({ message: 'Image moved to Trash' });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
