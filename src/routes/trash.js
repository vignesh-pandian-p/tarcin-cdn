const express = require('express');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const { updateUserUsage } = require('../utils/quotaHelper');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');
const { deleteGridFSFile } = require('../utils/gridfsHelper');
const { invalidateSet } = require('../utils/redisCache');

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };

const router = express.Router();

async function hardDeleteFolderCascade(folderId, userFilterId) {
    let totalSize = 0;
    
    // Find ALL child folders
    const filter = { parentId: folderId };
    if (userFilterId) filter.userId = userFilterId;
    
    const childFolders = await Folder.find(filter);
    for (const child of childFolders) {
        totalSize += await hardDeleteFolderCascade(child._id, userFilterId);
    }
    
    // Find ALL assets
    const assetFilter = { folderId };
    if (userFilterId) assetFilter.userId = userFilterId;
    
    const assets = await Asset.find(assetFilter);
    for (const asset of assets) {
        await deleteGridFSFile(asset.filename);
        totalSize += asset.size || 0;
        
        // Accurate quota decrement for each asset's specific uploader
        if (asset.size > 0) {
           await updateUserUsage(asset.userId, asset.size, 'subtract');
        }
    }
    await Asset.deleteMany(assetFilter);
    await Folder.deleteOne({ _id: folderId });
    return totalSize;
}

// Helper: Recursively restore all subfolders and their assets
async function restoreFolderCascade(folderId) {
    const childFolders = await Folder.find({ parentId: folderId });
    for (const child of childFolders) {
        child.isTrashed = false;
        child.trashedAt = null;
        await child.save();
        await restoreFolderCascade(child._id);
    }
    const assets = await Asset.find({ folderId });
    for (const asset of assets) {
        asset.isTrashed = false;
        asset.trashedAt = null;
        await asset.save();
    }
}

// GET /api/trash — List all trashed items for user
router.get('/', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const workspaceId = req.query.workspaceId;
        const filter = { isTrashed: true };
        
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }

        const allFolders = await Folder.find(filter).sort({ trashedAt: -1 }).lean();
        const allImages = await Asset.find(filter).sort({ trashedAt: -1 }).lean();

        // Create a Set of all trashed folder IDs for quick lookup
        const trashedFolderIds = new Set(allFolders.map(f => f._id.toString()));

        // Filter out folders and images whose parent folder is ALSO in the trash
        // This ensures the trash root only shows the top-level items that were deleted.
        const folders = allFolders.filter(f => {
            const hasParent = f.parentId && trashedFolderIds.has(f.parentId.toString());
            if (hasParent) console.log(`Hiding folder ${f.name} because parent is trashed`);
            return !hasParent;
        });
        const images = allImages.filter(img => {
            const hasParent = img.folderId && trashedFolderIds.has(img.folderId.toString());
            if (hasParent) console.log(`Hiding image ${img.originalName} because folder ${img.folderId} is trashed`);
            return !hasParent;
        });

        // Add absolute paths
        const pathCache = new Map();
        async function getAbsolutePath(parentId) {
            if (!parentId) return 'Root';
            const pidStr = parentId.toString();
            if (pathCache.has(pidStr)) return pathCache.get(pidStr);

            const parent = await Folder.findById(parentId).lean();
            if (!parent) {
                pathCache.set(pidStr, 'Root / [Unknown]');
                return 'Root / [Unknown]';
            }
            
            const parentPath = await getAbsolutePath(parent.parentId);
            const path = parentPath === 'Root' ? `Root / ${parent.name}` : `${parentPath} / ${parent.name}`;
            
            pathCache.set(pidStr, path);
            return path;
        }

        for (const f of folders) {
            f.absolutePath = await getAbsolutePath(f.parentId);
        }
        for (const img of images) {
            img.absolutePath = await getAbsolutePath(img.folderId);
        }

        console.log("Trash response items:", {
            folders: folders.map(f => ({ id: f._id, name: f.name, path: f.absolutePath })),
            images: images.map(i => ({ id: i._id, name: i.originalName, path: i.absolutePath }))
        });

        res.json({ folders, images });
    } catch (err) {
        console.error('List trash error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/trash/restore — Restore a folder or asset
router.post('/restore', authMiddleware, async (req, res) => {
    try {
        const { id, type } = req.body;
        
        let target;
        if (type === 'folder') {
            target = await Folder.findOne({ _id: id });
        } else {
            target = await Asset.findOne({ _id: id });
        }
        
        if (!target) return res.status(404).json({ message: 'Item not found in trash' });
        
        if (target.workspaceId) {
            const workspace = await Workspace.findById(target.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Admin']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions to restore' });
            }
        } else if (target.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }
        
        target.isTrashed = false;
        target.trashedAt = null;
        await target.save();
        
        if (type === 'folder') {
            await restoreFolderCascade(target._id);
        }
        
        // Invalidate cache and trigger UI update
        const io = req.app.get('io');
        const room = target.workspaceId ? target.workspaceId.toString() : target.userId.toString();
        await invalidateSet(`keys:folders:${room}`);
        await invalidateSet(`keys:images:${room}`);
        io.to(room).emit(type === 'folder' ? 'FOLDER_UPDATED' : 'IMAGE_UPDATED', target);
        
        res.json({ message: 'Item restored successfully' });
    } catch (err) {
        console.error('Restore item error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/permanent/:type/:id — Permanently delete an item
router.delete('/permanent/:type/:id', authMiddleware, async (req, res) => {
    try {
        const { type, id } = req.params;
        let sizeFreed = 0;
        let uploaderUserId;

        let target;
        if (type === 'folder') {
            target = await Folder.findOne({ _id: id });
        } else {
            target = await Asset.findOne({ _id: id });
        }
        
        if (!target) return res.status(404).json({ message: 'Item not found in trash' });
        
        if (target.workspaceId) {
            const workspace = await Workspace.findById(target.workspaceId);
            const member = workspace?.members.find(m => m.userId === req.user.userId);
            if (!member || roleHierarchy[member.role] < roleHierarchy['Admin']) {
                return res.status(403).json({ message: 'Insufficient workspace permissions' });
            }
        } else if (target.userId !== req.user.userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        if (type === 'folder') {
            // Need to cascade delete and potentially free space for DIFFERENT uploaders in the shared workspace!
            // Wait, hardDeleteFolderCascade just returns totalSize, but it might belong to different users... 
            // In a shared workspace, files from different users can be in the same folder.
            // Oh, hardDeleteFolderCascade takes userId filter! We need to adjust it to support workspace correctly if we're not filtering by userId.
            // For now, to be completely safe, we'll run the cascade, the cascade uses target.userId? Wait, the existing `hardDeleteFolderCascade` filters by `userId` strictly.
            // Let's modify hardDeleteFolderCascade logic explicitly inside the function or just use a general query.
            sizeFreed = await hardDeleteFolderCascade(target._id, null); // passing null to bypass userId filter
            uploaderUserId = target.userId; // actually quota refund might be complex for mixed workspaces. 
        } else {
            await deleteGridFSFile(target.filename);
            sizeFreed = target.size || 0;
            uploaderUserId = target.userId;
            await Asset.deleteOne({ _id: id });
        }

        if (sizeFreed > 0 && type !== 'folder') { 
            await updateUserUsage(uploaderUserId, sizeFreed, 'subtract');
        }

        res.json({ message: 'Item permanently deleted' });
    } catch (err) {
        console.error('Permanent delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/empty — Empty all trash
router.delete('/empty', authMiddleware, workspaceAuth('Admin'), async (req, res) => {
    try {
        const workspaceId = req.query.workspaceId;
        
        const filter = { isTrashed: true };
        if (workspaceId && workspaceId !== 'null' && workspaceId !== 'undefined') {
            filter.workspaceId = workspaceId;
        } else {
            filter.userId = req.user.userId;
            filter.workspaceId = null;
        }
        
        const assets = await Asset.find(filter);
        for (const asset of assets) {
            await deleteGridFSFile(asset.filename);
            if (asset.size > 0) {
                await updateUserUsage(asset.userId, asset.size, 'subtract');
            }
        }
        await Asset.deleteMany(filter);
        await Folder.deleteMany(filter);

        res.json({ message: 'Trash emptied successfully' });
    } catch (err) {
        console.error('Empty trash error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
