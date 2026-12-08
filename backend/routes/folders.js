const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const Image = require('../models/Image');
const fs = require('fs');
const path = require('path');
const { resolveSafePath } = require('../utils/fileSecurity');

const router = express.Router();
const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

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
        const filePath = resolveSafePath(UPLOADS_ROOT, String(image.userId), String(image.filename));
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
        if (!name || !String(name).trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }

        const hasParent = parentId !== undefined && parentId !== null && parentId !== '' && parentId !== 'null';
        if (hasParent) {
            if (!mongoose.Types.ObjectId.isValid(parentId)) {
                return res.status(400).json({ message: 'Invalid parentId' });
            }
            const parent = await Folder.findOne({ _id: parentId, userId: req.user.userId });
            if (!parent) return res.status(404).json({ message: 'Parent folder not found' });
        }

        const trimmedName = String(name).trim();
        const resolvedParentId = hasParent ? parentId : null;

        // Check no duplicate name in same parent
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: resolvedParentId,
            name: trimmedName,
        });
        if (existing) {
            return res.status(409).json({ message: 'A folder with this name already exists here' });
        }

        const folder = new Folder({
            userId: req.user.userId,
            name: trimmedName,
            parentId: resolvedParentId,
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
        const rawParentId = req.query.parentId;
        const isRoot = rawParentId === undefined || rawParentId === 'null' || rawParentId === '';
        if (!isRoot && !mongoose.Types.ObjectId.isValid(rawParentId)) {
            return res.status(400).json({ message: 'Invalid parentId' });
        }

        const folders = await Folder.find({
            userId: req.user.userId,
            parentId: isRoot ? null : rawParentId,
        }).sort({ name: 1 });

        res.json({ folders });
    } catch (err) {
        console.error('List folders error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders/tree — List all folders owned by the user for nested sidebar/move tree
router.get('/tree', authMiddleware, async (req, res) => {
    try {
        const folders = await Folder.find({ userId: req.user.userId })
            .sort({ name: 1 })
            .select('_id name parentId createdAt updatedAt');
        res.json({ folders });
    } catch (err) {
        console.error('Folder tree error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders/:id — Get single folder info
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Folder not found' });
        }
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
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Folder not found' });
        }
        const { name } = req.body;
        if (!name || !String(name).trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }

        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

        const trimmedName = String(name).trim();

        // Check no duplicate name in same parent
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: folder.parentId,
            name: trimmedName,
            _id: { $ne: folder._id },
        });
        if (existing) {
            return res.status(409).json({ message: 'A folder with this name already exists here' });
        }

        folder.name = trimmedName;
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
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Folder not found' });
        }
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
