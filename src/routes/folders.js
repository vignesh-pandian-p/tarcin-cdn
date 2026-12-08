const express = require('express');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const Asset = require('../models/Asset');
const fs = require('fs');
const path = require('path');
const { updateUserUsage } = require('../utils/quotaHelper');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');
const { resolveUploadPolicy, getStorageConfig, gdriveProvider } = require('../storage');

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };

const router = express.Router();

function escapeRegex(value = '') {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Helper: Recursively soft delete all subfolders and their assets in batches
async function softDeleteFolderCascade(folderId, userFilterId) {
    const baseFilter = userFilterId ? { userId: userFilterId } : {};
    const collectedFolderIds = [folderId];
    let frontier = [folderId];

    while (frontier.length > 0) {
        const children = await Folder.find(
            { parentId: { $in: frontier }, ...baseFilter },
            { _id: 1 }
        ).lean();
        if (children.length === 0) break;
        const childIds = children.map(c => c._id);
        collectedFolderIds.push(...childIds);
        frontier = childIds;
    }

    const trashedAt = new Date();
    await Promise.all([
        Asset.updateMany(
            { folderId: { $in: collectedFolderIds }, ...baseFilter },
            { $set: { isTrashed: true, trashedAt } }
        ),
        Folder.updateMany(
            { _id: { $in: collectedFolderIds }, ...baseFilter },
            { $set: { isTrashed: true, trashedAt } }
        ),
    ]);
}

// POST /api/folders — Create folder
router.post('/', authMiddleware, workspaceAuth('Member'), async (req, res) => {
    try {
        const { name, parentId } = req.body;
        const workspaceId = req.body.workspaceId || null;
        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }

        // Validate parentId belongs to this user
        if (parentId) {
            const parent = await Folder.findOne({ _id: parentId, userId: req.user.userId });
            if (!parent) return res.status(404).json({ message: 'Parent folder not found' });
        }

        // Check no duplicate name in same parent
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: parentId || null,
            name: name.trim(),
        });
        if (existing) {
            return res.status(409).json({ message: 'A folder with this name already exists here' });
        }

        const folder = new Folder({
            userId: req.user.userId,
            name: name.trim(),
            parentId: parentId || null,
            workspaceId: workspaceId,
        });
        await folder.save();

        resolveUploadPolicy({ userId: req.user.userId, workspaceId })
            .then(({ providerName, provider, storageConfig }) => {
                if (providerName === 'gdrive') {
                    return provider.ensureFolder(folder, { userId: req.user.userId, workspaceId }, storageConfig);
                }
            })
            .catch((syncErr) => console.warn('[GDrive] Folder create sync failed:', syncErr.message));

        res.status(201).json({ message: 'Folder created', folder });

        const io = req.app.get('io');
        const room = folder.workspaceId ? folder.workspaceId.toString() : folder.userId.toString();
        
        await invalidateSet(`keys:folders:${room}`);
        
        io.to(room).emit('FOLDER_CREATED', folder);
    } catch (err) {
        console.error('Create folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

const { invalidateCached, trackKeyInSet, invalidateSet } = require('../utils/redisCache');
const cacheMiddleware = require('../middleware/cacheMiddleware');

// GET /api/folders?parentId= — List folders in a parent
router.get('/', authMiddleware, workspaceAuth('Viewer'), cacheMiddleware(300, (req) => {
    // Generate a unique cache key for this specific folder view
    const parentId = req.query.parentId && req.query.parentId !== 'null' ? req.query.parentId : 'root';
    const workspaceId = req.query.workspaceId && req.query.workspaceId !== 'null' ? req.query.workspaceId : null;
    const scope = workspaceId || req.user.userId;
    const searchQuery = req.query.search || '';
    const type = req.query.type || '';
    const location = req.query.location || '';
    const dateModified = req.query.dateModified || '';
    const favouriteIds = req.query.favouriteIds || '';
    const contentQuery = req.query.contentQuery || '';

    const key = `cache:folders:${scope}:${parentId}:${searchQuery}:${type}:${location}:${dateModified}:${favouriteIds}:${contentQuery}`;
    
    // Track this key in a set for easy bulk invalidation later
    trackKeyInSet(`keys:folders:${scope}`, key, 300);
    return key;
}), async (req, res) => {
    try {
        const parentId = req.query.parentId || null;
        const workspaceId = req.query.workspaceId;
        
        const type = req.query.type;
        const location = req.query.location;
        const dateModified = req.query.dateModified;
        const favouriteIds = req.query.favouriteIds;
        const contentQuery = req.query.contentQuery;
        const normalizedLocation = location === 'Trash' ? 'In bin' : location;

        // Folders do not have file contents, so content search only applies to files.
        if ((type && type !== 'Any' && type !== 'Folders') || contentQuery?.trim()) {
            return res.json({ folders: [] });
        }

        const filter = {
            isTrashed: { $ne: true }
        };

        if (normalizedLocation === 'In bin') {
            filter.isTrashed = true;
        } else if (normalizedLocation === 'Favourites' && favouriteIds) {
            filter._id = { $in: favouriteIds.split(',') };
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

        const searchQuery = req.query.search;
        const isAdvancedSearch = (searchQuery) || (type && type !== 'Any') || (normalizedLocation && normalizedLocation !== 'Anywhere') || (dateModified && dateModified !== 'Any time');

        if (isAdvancedSearch) {
            if (searchQuery) {
                filter.name = { $regex: escapeRegex(searchQuery), $options: 'i' };
            }
        } else {
            filter.parentId = parentId === 'null' || !parentId ? null : parentId;
        }

        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }

        const folders = await Folder.find(filter)
            .sort({ name: 1 })
            .collation({ locale: 'en', numericOrdering: true, strength: 2 })
            .lean();

        res.json({ folders });
    } catch (err) {
        console.error('List folders error:', err);
        res.status(500).json({ message: err.message || 'Server error' });
    }
});

// GET /api/folders/:id — Get single folder info
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId }).lean();
        if (!folder) return res.status(404).json({ message: 'Folder not found' });
        res.json({ folder });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/folders/:id — Rename folder
router.patch('/:id', authMiddleware, async (req, res) => {
    try {
        const { name } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }

        const folder = await Folder.findOne({ _id: req.params.id });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });
        
        if (folder.workspaceId) {
            const workspace = await Workspace.findById(folder.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (folder.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Check no duplicate name in same parent
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: folder.parentId,
            name: name.trim(),
            _id: { $ne: folder._id },
        });
        if (existing) {
            return res.status(409).json({ message: 'A folder with this name already exists here' });
        }

        folder.name = name.trim();
        await folder.save();

        if (folder.driveFolderId) {
            getStorageConfig().then(cfg => gdriveProvider.renameFolder(folder, folder.name, cfg)).catch(() => {});
        }

        res.json({ message: 'Folder renamed', folder });

        const io = req.app.get('io');
        const room = folder.workspaceId ? folder.workspaceId.toString() : folder.userId.toString();
        
        await invalidateSet(`keys:folders:${room}`);
        
        io.to(room).emit('FOLDER_UPDATED', folder);
    } catch (err) {
        console.error('Rename folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/folders/:id/move — Move folder to another folder
router.patch('/:id/move', authMiddleware, async (req, res) => {
    try {
        const { parentId } = req.body;

        const folder = await Folder.findOne({ _id: req.params.id });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });
        
        if (folder.workspaceId) {
            const workspace = await Workspace.findById(folder.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Member']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (folder.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        if (String(folder._id) === String(parentId)) {
            return res.status(400).json({ message: 'Cannot move folder into itself' });
        }

        folder.parentId = parentId || null;
        await folder.save();

        if (folder.driveFolderId) {
            (async () => {
                const cfg = await getStorageConfig();
                const parentDoc = parentId ? await Folder.findById(parentId) : null;
                await gdriveProvider.moveFolder(folder, parentDoc, cfg);
            })().catch(() => {});
        }

        res.json({ message: 'Folder moved', folder });

        const io = req.app.get('io');
        const room = folder.workspaceId ? folder.workspaceId.toString() : folder.userId.toString();
        
        await invalidateSet(`keys:folders:${room}`);
        
        io.to(room).emit('FOLDER_UPDATED', folder);
    } catch (err) {
        console.error('Move folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/folders/:id — Soft delete folder (cascade)
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });
        
        if (folder.workspaceId) {
            const workspace = await Workspace.findById(folder.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Admin']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions to delete' });
            }
        } else if (folder.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        await softDeleteFolderCascade(folder._id, folder.workspaceId ? null : req.user.userId);
        if (folder.driveFolderId) {
            getStorageConfig().then(cfg => gdriveProvider.trashFolder(folder, true, cfg)).catch(() => {});
        }
        
        // No quota decrement for soft deletion

        res.json({ message: 'Folder and all contents moved to trash' });

        const io = req.app.get('io');
        const room = folder.workspaceId ? folder.workspaceId.toString() : folder.userId.toString();
        
        await invalidateSet(`keys:folders:${room}`);
        
        io.to(room).emit('FOLDER_DELETED', folder._id);
    } catch (err) {
        console.error('Delete folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.softDeleteFolderCascade = softDeleteFolderCascade;
module.exports = router;
