const express = require('express');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const path = require('path');
const fs = require('fs');
const { updateUserUsage } = require('../utils/quotaHelper');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');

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
        const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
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

        const folders = await Folder.find(filter).sort({ trashedAt: -1 });
        const images = await Asset.find(filter).sort({ trashedAt: -1 });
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
            const filePath = path.join(__dirname, '..', 'uploads', target.userId, target.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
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
            const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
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
