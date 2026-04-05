const express = require('express');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const Asset = require('../models/Asset');
const fs = require('fs');
const path = require('path');
const { updateUserUsage } = require('../utils/quotaHelper');

const router = express.Router();

// Helper: Recursively soft delete all subfolders and their assets
async function softDeleteFolderCascade(folderId, userId) {
    // Find all direct child folders
    const childFolders = await Folder.find({ parentId: folderId, userId });
    for (const child of childFolders) {
        await softDeleteFolderCascade(child._id, userId);
    }

    // Soft delete all assets inside this folder
    const assets = await Asset.find({ folderId, userId });
    for (const asset of assets) {
        asset.isTrashed = true;
        asset.trashedAt = new Date();
        await asset.save();
    }

    // Soft delete this folder
    const folder = await Folder.findById(folderId);
    if (folder) {
        folder.isTrashed = true;
        folder.trashedAt = new Date();
        await folder.save();
    }
}

// POST /api/folders — Create folder
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, parentId } = req.body;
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
        });
        await folder.save();

        res.status(201).json({ message: 'Folder created', folder });
    } catch (err) {
        console.error('Create folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders?parentId= — List folders in a parent
router.get('/', authMiddleware, async (req, res) => {
    try {
        const parentId = req.query.parentId || null;
        const folders = await Folder.find({
            userId: req.user.userId,
            parentId: parentId === 'null' || !parentId ? null : parentId,
            isTrashed: { $ne: true }
        }).sort({ name: 1 });

        res.json({ folders });
    } catch (err) {
        console.error('List folders error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders/:id — Get single folder info
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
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

        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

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

        res.json({ message: 'Folder renamed', folder });
    } catch (err) {
        console.error('Rename folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/folders/:id — Soft delete folder (cascade)
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

        await softDeleteFolderCascade(folder._id, req.user.userId);
        
        // No quota decrement for soft deletion

        res.json({ message: 'Folder and all contents moved to trash' });
    } catch (err) {
        console.error('Delete folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
