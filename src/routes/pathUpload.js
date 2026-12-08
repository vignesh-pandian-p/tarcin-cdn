const express = require('express');
const multer = require('multer');
const path = require('path');

const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { reserveUserQuota, releaseUserQuota } = require('../utils/quotaHelper');
const { createPreUploadGuard } = require('../utils/uploadPrecheck');
const { getCdnBaseUrl } = require('../utils/cdnHeaders');
const policyStorage = require('../storage/MulterPolicyStorage');
const { cleanupUploadedStorage } = require('../utils/assetReplace');
const { indexAssetSearchTextAsync } = require('../utils/textIndexer');

const router = express.Router();
const preUploadGuard = createPreUploadGuard({ checkDuplicate: false });
const roleHierarchy = { Owner: 4, Admin: 3, Member: 2, Viewer: 1 };

const storage = policyStorage;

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
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'audio/aac',
    'audio/x-wav',
    'audio/x-m4a',
    'audio/mp4',
    'audio/webm',
    'audio/flac',
    // Executables & installers
    'application/x-msdownload',
    'application/x-msdos-program',
    'application/octet-stream',
    'application/vnd.microsoft.portable-executable',
    'application/x-msi',
    'application/x-ms-installer',
    'application/x-debian-package',
    'application/vnd.debian.binary-package',
    'application/x-rpm',
    'application/x-apple-diskimage',
    'application/vnd.android.package-archive',
    'application/x-sh',
    'application/x-executable',
    'application/x-elf',
    'application/x-iso9660-image',
]);

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        // Accept all image, video, audio, application, text, font MIME types
        if (
            file.mimetype.startsWith('image/') ||
            file.mimetype.startsWith('video/') ||
            file.mimetype.startsWith('audio/') ||
            file.mimetype.startsWith('application/') ||
            file.mimetype.startsWith('text/') ||
            file.mimetype.startsWith('font/')
        ) return cb(null, true);
        // Also allow common code/binary extensions reported as octet-stream
        const ext = require('path').extname(file.originalname).toLowerCase();
        const allowedExts = new Set([
            '.exe','.msi','.dmg','.apk','.deb','.rpm','.sh','.bin','.iso','.dll','.img',
            '.py','.js','.ts','.jsx','.tsx','.java','.c','.cpp','.cs','.go','.rb','.php',
            '.swift','.kt','.rs','.r','.m','.h','.hpp','.lua','.pl','.scala','.sql',
            '.yml','.yaml','.toml','.ini','.cfg','.env',
        ]);
        if (allowedExts.has(ext)) return cb(null, true);
        return cb(new Error('File type not allowed'), false);
    },
    limits: { fileSize: 100 * 1024 * 1024 },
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

async function removeUploadedFile(req) {
    if (!req.file) return;
    await cleanupUploadedStorage(req.file);
}

function detectAssetType(mimeType, originalname) {
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/')) return 'audio';
    const ext = require('path').extname(originalname || '').toLowerCase();
    const codeExts = new Set([
        '.py','.js','.ts','.jsx','.tsx','.java','.c','.cpp','.cs','.go',
        '.rb','.php','.swift','.kt','.rs','.r','.m','.h','.hpp','.lua',
        '.pl','.scala','.sql','.sh','.bash','.zsh','.fish','.ps1','.bat',
        '.cmd','.yml','.yaml','.toml','.ini','.cfg','.env','.dockerfile',
        '.makefile','.gradle','.cmake','.tf','.hcl','.dart','.vue','.svelte',
    ]);
    const binaryExts = new Set([
        '.exe','.msi','.dmg','.apk','.deb','.rpm','.bin','.iso','.dll',
        '.img','.appimage','.elf','.so','.dylib',
    ]);
    const binaryMimes = new Set([
        'application/x-msdownload','application/x-msdos-program',
        'application/octet-stream','application/vnd.microsoft.portable-executable',
        'application/x-msi','application/x-debian-package','application/x-rpm',
        'application/x-apple-diskimage','application/vnd.android.package-archive',
        'application/x-executable','application/x-elf','application/x-iso9660-image',
    ]);
    if (codeExts.has(ext)) return 'code';
    if (binaryMimes.has(mimeType) || binaryExts.has(ext)) return 'binary';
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

router.post(/^\/(.*)$/, authMiddleware, preUploadGuard, uploadMiddleware, async (req, res) => {
    let reservedQuota = 0;
    try {
        if (!req.file) return res.status(400).json({ message: 'No file provided' });

        const segments = getPathSegments(req.params[0]);
        if (segments.length === 0) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Folder path is required' });
        }

        const workspaceId = await ensureWorkspaceMember(req.body.workspaceId || req.query.workspaceId, req.user.userId);
        const folder = await resolveFolderPath({ segments, userId: req.user.userId, workspaceId });

        const type = detectAssetType(req.file.mimetype, req.file.originalname);
        if (type === 'document' && req.file.size > 100 * 1024 * 1024) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Document size exceeds 100MB limit' });
        }

        // Prevent duplicate file names before reserving quota
        const duplicateFilter = {
            originalName: req.file.originalname,
            folderId: folder._id,
            workspaceId: workspaceId || null,
            isTrashed: { $ne: true }
        };
        if (!workspaceId) duplicateFilter.userId = req.user.userId;
        const existingAsset = await Asset.findOne(duplicateFilter);
        
        if (existingAsset) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'File name already exists' });
        }

        const quotaRes = await reserveUserQuota(req.user.userId, req.file.size);
        if (!quotaRes.ok && quotaRes.exceeded) {
            removeUploadedFile(req);
            return res.status(400).json({ message: 'Storage limit exceeded' });
        }
        reservedQuota = quotaRes.reserved || 0;

        const cdnUrl = `${getCdnBaseUrl()}/${req.user.userId}/${req.file.filename}`;
        const asset = new Asset({
            userId: req.user.userId,
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            type,
            cdnUrl,
            storageProvider: req.file.storageProvider || 'gridfs',
            storageKey: req.file.storageKey || req.file.filename,
            storageMeta: req.file.providerMeta || {},
            checksum: req.file.checksum || null,
            folderId: folder._id,
            workspaceId: workspaceId || null,
        });
        await asset.save();

        res.status(201).json({
            message: 'Asset uploaded successfully',
            folder,
            image: asset,
        });

        const io = req.app.get('io');
        const room = asset.workspaceId ? asset.workspaceId.toString() : asset.userId.toString();
        indexAssetSearchTextAsync(asset);
        io.to(room).emit('ASSET_CREATED', asset);
    } catch (err) {
        if (reservedQuota > 0) {
            await releaseUserQuota(req.user.userId, reservedQuota).catch(() => {});
        }
        removeUploadedFile(req);
        console.error('Path upload error:', err);
        res.status(err.status || 500).json({ message: err.message || 'Upload failed' });
    }
});

module.exports = router;
