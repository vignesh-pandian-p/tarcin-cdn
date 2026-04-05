const express = require('express');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const path = require('path');
const fs = require('fs');
const { updateUserUsage } = require('../utils/quotaHelper');

const router = express.Router();

async function hardDeleteFolderCascade(folderId, userId) {
    let totalSize = 0;
    // Find ALL child folders (including trashed ones from softDeleteFolderCascade)
    const childFolders = await Folder.find({ parentId: folderId, userId });
    for (const child of childFolders) {
        totalSize += await hardDeleteFolderCascade(child._id, userId);
    }
    // Find ALL assets (including isTrashed: true — they are trashed along with the folder)
    const assets = await Asset.find({ folderId, userId });
    for (const asset of assets) {
        const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        totalSize += asset.size || 0;
    }
    await Asset.deleteMany({ folderId, userId });
    await Folder.deleteOne({ _id: folderId });
    return totalSize;
}

// GET /api/trash — List all trashed items for user
router.get('/', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const folders = await Folder.find({ userId, isTrashed: true }).sort({ trashedAt: -1 });
        const images = await Asset.find({ userId, isTrashed: true }).sort({ trashedAt: -1 });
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
        if (type === 'folder') {
            const folder = await Folder.findOne({ _id: id, userId: req.user.userId });
            if (!folder) return res.status(404).json({ message: 'Folder not found in trash' });
            folder.isTrashed = false;
            folder.trashedAt = null;
            await folder.save();
        } else {
            const asset = await Asset.findOne({ _id: id, userId: req.user.userId });
            if (!asset) return res.status(404).json({ message: 'Asset not found in trash' });
            asset.isTrashed = false;
            asset.trashedAt = null;
            await asset.save();
        }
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

        if (type === 'folder') {
            const folder = await Folder.findOne({ _id: id, userId: req.user.userId });
            if (!folder) return res.status(404).json({ message: 'Folder not found in trash' });
            sizeFreed = await hardDeleteFolderCascade(folder._id, req.user.userId);
        } else {
            const asset = await Asset.findOne({ _id: id, userId: req.user.userId });
            if (!asset) return res.status(404).json({ message: 'Asset not found in trash' });
            
            const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            sizeFreed = asset.size || 0;
            await Asset.deleteOne({ _id: id });
        }

        if (sizeFreed > 0) {
            await updateUserUsage(req.user.userId, sizeFreed, 'subtract');
        }

        res.json({ message: 'Item permanently deleted' });
    } catch (err) {
        console.error('Permanent delete error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/empty — Empty all trash
router.delete('/empty', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        let sizeFreed = 0;
        
        const assets = await Asset.find({ userId, isTrashed: true });
        for (const asset of assets) {
            const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            sizeFreed += asset.size || 0;
        }
        await Asset.deleteMany({ userId, isTrashed: true });
        await Folder.deleteMany({ userId, isTrashed: true });

        if (sizeFreed > 0) {
            await updateUserUsage(userId, sizeFreed, 'subtract');
        }

        res.json({ message: 'Trash emptied successfully' });
    } catch (err) {
        console.error('Empty trash error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
