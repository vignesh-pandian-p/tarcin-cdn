const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const User = require('../models/User');
const { updateUserUsage } = require('../utils/quotaHelper');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');
const gridfsStorage = require('../utils/gridfsStorage');
const { deleteGridFSFile } = require('../utils/gridfsHelper');

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };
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
    'hcl', 'dart', 'vue', 'svelte', 'graphql', 'proto'
]);
const MAX_CONTENT_SEARCH_BYTES = 2 * 1024 * 1024;

const router = express.Router();

function escapeRegex(value = '') {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isTextSearchableAsset(asset) {
    if (!asset?.filename || !asset?.size || asset.size > MAX_CONTENT_SEARCH_BYTES) return false;
    if (asset.type === 'code') return true;
    if (asset.mimeType?.startsWith('text/')) return true;
    if (TEXT_SEARCHABLE_MIME_TYPES.has(asset.mimeType)) return true;

    const ext = path.extname(asset.originalName || '').slice(1).toLowerCase();
    return TEXT_SEARCHABLE_EXTENSIONS.has(ext);
}

async function readGridFsFileText(filename) {
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });

    return new Promise((resolve, reject) => {
        const chunks = [];
        const stream = bucket.openDownloadStreamByName(filename);

        stream.on('data', (chunk) => chunks.push(chunk));
        stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        stream.on('error', reject);
    });
}

async function assetContainsText(asset, needle) {
    if (!needle) return true;
    if (!isTextSearchableAsset(asset)) return false;

    try {
        const text = await readGridFsFileText(asset.filename);
        return text.toLowerCase().includes(needle.toLowerCase());
    } catch (error) {
        console.warn(`[search] Could not read asset content for ${asset.filename}:`, error.message);
        return false;
    }
}

// GridFS storage — streams directly into MongoDB
const storage = gridfsStorage;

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
        'application/x-gzip',
        // Executables & installers
        'application/x-msdownload',           // .exe, .dll
        'application/x-msdos-program',        // .exe (alt)
        'application/octet-stream',           // generic binary (.exe, .bin, .img, .iso)
        'application/vnd.microsoft.portable-executable', // .exe (PE format)
        'application/x-msi',                  // .msi
        'application/x-ms-installer',         // .msi (alt)
        'application/x-debian-package',       // .deb
        'application/vnd.debian.binary-package', // .deb (alt)
        'application/x-rpm',                  // .rpm
        'application/x-apple-diskimage',      // .dmg
        'application/vnd.android.package-archive', // .apk
        'application/x-sh',                   // .sh shell scripts
        'application/x-executable',           // generic executable
        'application/x-elf',                  // Linux ELF binary
        'application/x-iso9660-image',        // .iso
    ];
    
    const allowedAudio = [
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',
        'audio/aac',
        'audio/x-wav',
        'audio/x-m4a',
        'audio/mp4',
        'audio/webm',
        'audio/flac'
    ];
    
    // Allow images, videos, audio, and all application/* and text/* types
    // This covers documents, executables, code files, etc.
    if (
        file.mimetype.startsWith('image/') ||
        file.mimetype.startsWith('video/') ||
        file.mimetype.startsWith('audio/') ||
        file.mimetype.startsWith('application/') ||
        file.mimetype.startsWith('text/') ||
        file.mimetype.startsWith('font/')
    ) {
        cb(null, true);
    } else {
        // Also allow by extension for files browsers report as octet-stream
        const ext = require('path').extname(file.originalname).toLowerCase();
        const allowedExts = new Set([
            '.exe','.msi','.dmg','.apk','.deb','.rpm','.sh','.bin','.iso','.dll','.img','.appimage',
            '.py','.js','.ts','.jsx','.tsx','.java','.c','.cpp','.cs','.go','.rb','.php',
            '.swift','.kt','.rs','.r','.m','.h','.hpp','.lua','.pl','.scala','.sql',
            '.yml','.yaml','.toml','.ini','.cfg','.env','.dockerfile','.makefile',
        ]);
        if (allowedExts.has(ext)) return cb(null, true);
        cb(new Error('File type not allowed'), false);
    }
};

const upload = multer({ 
    storage, 
    fileFilter, 
    limits: { fileSize: 100 * 1024 * 1024 } 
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
        
        // Prevent duplicate file names
        const existingAsset = await Asset.findOne({
            userId: req.user.userId,
            originalName: req.file.originalname,
            folderId: folderId,
            workspaceId: workspaceId,
            isTrashed: { $ne: true }
        });
        
        if (existingAsset) {
            await deleteGridFSFile(req.file.filename);
            return res.status(400).json({ message: 'File name already exists' });
        }

        const cdnUrl = `${process.env.CDN_BASE_URL}/${req.user.userId}/${req.file.filename}`;
        
        // Detect asset type from mimetype + extension
        const ext = require('path').extname(req.file.originalname).toLowerCase();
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

        let type = 'document';
        if (req.file.mimetype.startsWith('image/')) {
            type = 'image';
        } else if (req.file.mimetype.startsWith('video/')) {
            type = 'video';
        } else if (req.file.mimetype.startsWith('audio/')) {
            type = 'audio';
        } else if (codeExts.has(ext)) {
            type = 'code';
        } else if (binaryMimes.has(req.file.mimetype) || binaryExts.has(ext)) {
            type = 'binary';
        }

        // Specific size limit for documents (100MB)
        if (type === 'document' && req.file.size > 100 * 1024 * 1024) {
            await deleteGridFSFile(req.file.filename);
            return res.status(400).json({ message: 'Document size exceeds 100MB limit' });
        }

        // STORAGE QUOTA CHECK
        const user = await User.findOne({ userId: req.user.userId });
        if (user && user.usedBytes + req.file.size > user.quotaBytes) {
            await deleteGridFSFile(req.file.filename);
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
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit('ASSET_CREATED', asset);
    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ message: err.message || 'Upload failed' });
    }
});

const cacheMiddleware = require('../middleware/cacheMiddleware');
const { invalidateSet, trackKeyInSet } = require('../utils/redisCache');

// GET /api/images?folderId=  (null/missing = root)
router.get('/', authMiddleware, workspaceAuth('Viewer'), cacheMiddleware(300, (req) => {
    const folderId = req.query.folderId && req.query.folderId !== 'null' ? req.query.folderId : 'root';
    const workspaceId = req.query.workspaceId && req.query.workspaceId !== 'null' ? req.query.workspaceId : null;
    const scope = workspaceId || req.user.userId;
    const searchQuery = req.query.search || '';
    const type = req.query.type || '';
    const location = req.query.location || '';
    const dateModified = req.query.dateModified || '';
    const favouriteIds = req.query.favouriteIds || '';
    const contentQuery = req.query.contentQuery || '';
    const recent = req.query.recent === 'true' ? 'true' : 'false';

    const key = `cache:images:${scope}:${folderId}:${searchQuery}:${type}:${location}:${dateModified}:${favouriteIds}:${contentQuery}:${recent}`;
    trackKeyInSet(`keys:images:${scope}`, key, 300);
    return key;
}), async (req, res) => {
    try {
        const folderId = req.query.folderId;
        const workspaceId = req.query.workspaceId;
        
        const filter = {
            isTrashed: { $ne: true }
        };

        const searchQuery = req.query.search;
        const type = req.query.type;
        const location = req.query.location;
        const dateModified = req.query.dateModified;
        const favouriteIds = req.query.favouriteIds;
        const contentQuery = req.query.contentQuery;
        const normalizedLocation = location === 'Trash' ? 'In bin' : location;

        if (type === 'Folders') {
            return res.json({ images: [] });
        }

        if (normalizedLocation === 'In bin') {
            filter.isTrashed = true;
        } else if (normalizedLocation === 'Favourites' && favouriteIds) {
            filter._id = { $in: favouriteIds.split(',') };
        }

        if (type && type !== 'Any' && type !== 'Folders') {
            const typeMap = {
                'Images': 'image',
                'Videos': 'video',
                'Audio': 'audio',
                'Documents': 'document',
                'Code': 'code',
                'Binaries': 'binary'
            };
            if (typeMap[type]) filter.type = typeMap[type];
        }

        if (dateModified && dateModified !== 'Any time') {
            const now = new Date();
            let startDate = new Date();
            if (dateModified === 'Today') startDate.setHours(0,0,0,0);
            else if (dateModified === 'Last 7 days') startDate.setDate(now.getDate() - 7);
            else if (dateModified === 'Last 30 days') startDate.setDate(now.getDate() - 30);
            else if (dateModified === 'This year') startDate = new Date(now.getFullYear(), 0, 1);
            filter.updatedAt = { $gte: startDate };
        }

        const recent = req.query.recent === 'true';
        
        if (recent) {
            filter.lastAccessedAt = { $exists: true, $ne: null };
        }

        const isAdvancedSearch = recent || (searchQuery) || (type && type !== 'Any') || (normalizedLocation && normalizedLocation !== 'Anywhere') || (dateModified && dateModified !== 'Any time') || contentQuery;

        if (isAdvancedSearch) {
            if (searchQuery) {
                filter.originalName = { $regex: escapeRegex(searchQuery), $options: 'i' };
            }
        } else {
            filter.folderId = folderId === undefined || folderId === 'null' || folderId === '' ? null : folderId;
        }
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }
        
        let query = Asset.find(filter).sort(recent ? { lastAccessedAt: -1 } : { createdAt: -1 });
        if (recent) {
            query = query.limit(100);
        }
        
        let assets = await query.exec();

        if (contentQuery?.trim()) {
            const matches = await Promise.all(
                assets.map(async (asset) => ((await assetContainsText(asset, contentQuery.trim())) ? asset : null))
            );
            assets = matches.filter(Boolean);
        }

        res.json({ images: assets }); // Keeping 'images' key for frontend compatibility
    } catch (err) {
        console.error('List assets error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/:id/access
router.post('/:id/access', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        if (!asset) {
            require('fs').appendFileSync('access-error.log', '404 Asset not found: ' + req.params.id + '\\n');
            return res.status(404).json({ message: 'Asset not found' });
        }
        
        asset.lastAccessedAt = Date.now();
        await asset.save();
        
        const { invalidateSet } = require('../utils/redisCache');
        const scope = asset.workspaceId || asset.userId;
        invalidateSet(`keys:images:${scope}`);
        
        res.json({ success: true });
    } catch (err) {
        require('fs').appendFileSync('access-error.log', err.toString() + '\\n' + err.stack + '\\n');
        console.error('Access tracking error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/images/all — Fetch all assets for analytics (includes files in ALL folders)
router.get('/all', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const workspaceId = req.query.workspaceId;
        const filter = { isTrashed: { $ne: true } };
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            // Use $in: [null] to match both null AND missing workspaceId fields
            filter.workspaceId = { $in: [null] };
        }
        // NOTE: No folderId filter — this returns ALL files in ALL folders
        const assets = await Asset.find(filter)
            .populate('folderId', 'name')   // include folder name for display
            .sort({ views: -1, createdAt: -1 });
        res.json({ images: assets });
    } catch (err) {
        console.error('Fetch all assets error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/images/track-view/:id — Explicitly track a view (called by /view/[id] page)
router.post('/track-view/:id', async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        if (!asset || asset.isTrashed) return res.status(404).json({ message: 'Not found' });

        // Anyone who can access the asset can trigger a view count
        const updatedAsset = await Asset.findByIdAndUpdate(
            req.params.id,
            { $inc: { views: 1 } },
            { new: true }
        );
        if (updatedAsset) {
            const room = updatedAsset.workspaceId
                ? updatedAsset.workspaceId.toString()
                : updatedAsset.userId.toString();
            req.app.get('io')?.to(room).emit('ASSET_VIEWED', { _id: updatedAsset._id, views: updatedAsset.views });
        }
        res.json({ ok: true, views: updatedAsset.views });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/images/asset/:id — Fetch a single asset by ID
router.get('/asset/:id', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.id);
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        
        if (asset.workspaceId) {
            const workspace = await Workspace.findById(asset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Viewer']) {
                return res.status(403).json({ message: 'Forbidden' });
            }
        } else if (asset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }
        res.json({ image: asset });
    } catch (err) {
        console.error('Fetch asset error:', err);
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
        await invalidateSet(`keys:images:${room}`);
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
        await invalidateSet(`keys:images:${room}`);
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
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit('ASSET_DELETED', asset._id);
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});


// POST /api/images/copy-batch - Copy multiple assets efficiently
router.post('/copy-batch', authMiddleware, async (req, res) => {
    try {
        const { assetIds, folderId, workspaceId } = req.body;
        if (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0) {
            return res.status(400).json({ message: 'No assets provided' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (workspaceId) {
            const targetWorkspace = await Workspace.findById(workspaceId);
            const targetMember = targetWorkspace?.members.find(m => m.userId === req.user.userId);
            if (!targetMember || roleHierarchy[targetMember.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        }

        const mongoose = require('mongoose');
        const crypto = require('crypto');
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
        
        let totalSizeToAdd = 0;
        const validAssets = [];

        for (const id of assetIds) {
            const originalAsset = await Asset.findOne({ _id: id });
            if (!originalAsset) continue;

            if (originalAsset.workspaceId) {
                const workspace = await Workspace.findById(originalAsset.workspaceId);
                const member = workspace?.members.find(m => m.userId === req.user.userId);
                if (!member || roleHierarchy[member.role] < roleHierarchy['Viewer']) continue;
            } else if (originalAsset.userId !== req.user.userId) {
                continue;
            }

            const origFolderStr = originalAsset.folderId ? originalAsset.folderId.toString() : null;
            const reqFolderStr = folderId ? folderId.toString() : null;
            const origWorkspaceStr = originalAsset.workspaceId ? originalAsset.workspaceId.toString() : null;
            const reqWorkspaceStr = workspaceId ? workspaceId.toString() : null;
            if (origFolderStr === reqFolderStr && origWorkspaceStr === reqWorkspaceStr) continue;

            validAssets.push(originalAsset);
            totalSizeToAdd += originalAsset.size;
        }

        if (validAssets.length === 0) {
            return res.status(400).json({ message: 'No valid files to copy or files already exist in destination' });
        }

        if (user.usedBytes + totalSizeToAdd > user.quotaBytes) {
            return res.status(400).json({ message: 'Storage quota exceeded for batch copy' });
        }

        const copiedAssets = [];

        for (const originalAsset of validAssets) {
            const newFilename = crypto.randomBytes(16).toString('hex') + require('path').extname(originalAsset.originalName || '');
            
            const downloadStream = bucket.openDownloadStreamByName(originalAsset.filename);
            const uploadStream = bucket.openUploadStream(newFilename, {
                contentType: originalAsset.mimeType
            });

            await new Promise((resolve, reject) => {
                downloadStream.pipe(uploadStream)
                    .on('error', reject)
                    .on('finish', resolve);
            });

            let baseName = originalAsset.originalName;
            const extMatch = baseName.match(/(\.[^.]+)$/);
            let ext = '';
            if (extMatch) {
                ext = extMatch[1];
                baseName = baseName.slice(0, -ext.length);
            }
            if (!baseName.endsWith(' - Copy')) {
                baseName += ' - Copy';
            }
            
            let cdnUrl = workspaceId ? `${process.env.CDN_BASE_URL}/${workspaceId}/${newFilename}` : `${process.env.CDN_BASE_URL}/${req.user.userId}/${newFilename}`;

            const newAsset = new Asset({
                filename: newFilename,
                originalName: baseName + ext,
                mimeType: originalAsset.mimeType,
                size: originalAsset.size,
                type: originalAsset.type,
                userId: req.user.userId,
                workspaceId: workspaceId || null,
                folderId: folderId || null,
                cdnUrl: cdnUrl
            });

            await newAsset.save();
            copiedAssets.push(newAsset);
        }

        const { updateUserUsage } = require('../utils/quotaHelper');
        await updateUserUsage(req.user.userId, totalSizeToAdd, 'add');

        const { invalidateSet } = require('../utils/redisCache');
        const room = workspaceId ? workspaceId.toString() : req.user.userId.toString();
        await invalidateSet(`keys:images:${room}`);

        const io = req.app.get('io');
        if (io) {
            copiedAssets.forEach(asset => {
                io.to(room).emit('ASSET_ADDED', asset);
            });
        }

        res.json({ message: 'Batch copy successful', images: copiedAssets });
    } catch (err) {
        console.error('Batch copy error:', err);
        res.status(500).json({ message: 'Server error during batch copy' });
    }
});

// POST /api/images/:id/copy - Copy an asset
router.post('/:id/copy', authMiddleware, async (req, res) => {
    try {
        const { folderId, workspaceId } = req.body;
        const mongoose = require('mongoose');
        const crypto = require('crypto');
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });

        const originalAsset = await Asset.findOne({ _id: req.params.id });
        if (!originalAsset) return res.status(404).json({ message: 'Asset not found' });
        
        if (originalAsset.workspaceId) {
            const workspace = await Workspace.findById(originalAsset.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Viewer']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (originalAsset.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (user.usedBytes + originalAsset.size > user.quotaBytes) {
             return res.status(400).json({ message: 'Storage limit exceeded' });
        }

        const newFilename = crypto.randomBytes(16).toString('hex') + require('path').extname(originalAsset.originalName || '');
        
        const downloadStream = bucket.openDownloadStreamByName(originalAsset.filename);
        const uploadStream = bucket.openUploadStream(newFilename, {
            contentType: originalAsset.mimeType
        });

        await new Promise((resolve, reject) => {
            downloadStream.pipe(uploadStream)
                .on('error', reject)
                .on('finish', resolve);
        });

        let baseName = originalAsset.originalName;
        const extMatch = baseName.match(/(\.[^.]+)$/);
        let ext = '';
        if (extMatch) {
            ext = extMatch[1];
            baseName = baseName.slice(0, -ext.length);
        }
        if (!baseName.endsWith(' - Copy')) {
            baseName += ' - Copy';
        }
        
        let cdnUrl = workspaceId ? `${process.env.CDN_BASE_URL}/${workspaceId}/${newFilename}` : `${process.env.CDN_BASE_URL}/${req.user.userId}/${newFilename}`;

        const newAsset = new Asset({
            filename: newFilename,
            originalName: baseName + ext,
            mimeType: originalAsset.mimeType,
            size: originalAsset.size,
            type: originalAsset.type,
            userId: req.user.userId,
            workspaceId: workspaceId || null,
            folderId: folderId || null,
            cdnUrl: cdnUrl
        });

        await newAsset.save();

        const { updateUserUsage } = require('../utils/quotaHelper');
        await updateUserUsage(req.user.userId, originalAsset.size, 'add');

        const { invalidateSet } = require('../utils/redisCache');
        const room = newAsset.workspaceId ? newAsset.workspaceId.toString() : newAsset.userId.toString();
        await invalidateSet('keys:images:' + room);
        req.app.get('io')?.to(room).emit('ASSET_ADDED', newAsset);

        res.json({ message: 'Asset copied successfully', image: newAsset });
    } catch (err) {
        console.error('Copy error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;

