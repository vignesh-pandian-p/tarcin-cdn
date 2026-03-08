const express = require('express');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const Image = require('../models/Image');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// Helper: Recursively delete all subfolders and their images
async function deleteFolderCascade(folderId, userId) {
    // Find all direct child folders
    const childFolders = await Folder.find({ parentId: folderId, userId });
    for (const child of childFolders) {
        await deleteFolderCascade(child._id, userId);
    }

    // Delete all images inside this folder
    const images = await Image.find({ folderId, userId });
    for (const image of images) {
        const filePath = path.join(__dirname, '..', 'uploads', image.userId, image.filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await Image.deleteMany({ folderId, userId });

    // Delete this folder
    await Folder.deleteOne({ _id: folderId });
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

// DELETE /api/folders/:id — Delete folder (cascade)
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

        await deleteFolderCascade(folder._id, req.user.userId);

        res.json({ message: 'Folder and all contents deleted' });
    } catch (err) {
        console.error('Delete folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
