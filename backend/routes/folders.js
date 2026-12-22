const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const {
    hardDeleteFolderCascade,
    softTrashFolderCascade,
    releaseQuotaSafely,
} = require('../utils/trashHelper');

const router = express.Router();

// POST /api/folders — Create folder
router.post('/', authMiddleware, async (req, res) => {
    try {
        if (typeof req.body?.name !== 'string' || !req.body.name.trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }
        const { parentId } = req.body;

        const hasParent = parentId !== undefined && parentId !== null && parentId !== '' && parentId !== 'null';
        if (hasParent) {
            if (typeof parentId !== 'string' || !mongoose.Types.ObjectId.isValid(parentId)) {
                return res.status(400).json({ message: 'Invalid parentId' });
            }
            const parent = await Folder.findOne({ _id: parentId, userId: req.user.userId, isTrashed: { $ne: true } });
            if (!parent) return res.status(404).json({ message: 'Parent folder not found' });
        }

        const trimmedName = req.body.name.replace(/[\u0000-\u001F\u007F]/g, '').trim();
        if (!trimmedName || trimmedName.length > 120) {
            return res.status(400).json({ message: 'Folder name must be between 1 and 120 characters' });
        }
        const resolvedParentId = hasParent ? parentId : null;

        // Check no duplicate name in same parent among active folders
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: resolvedParentId,
            name: trimmedName,
            isTrashed: { $ne: true },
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

// GET /api/folders?parentId= — List active folders in a parent
router.get('/', authMiddleware, async (req, res) => {
    try {
        const rawParentId = req.query.parentId;
        const isRoot = rawParentId === undefined || rawParentId === 'null' || rawParentId === '';
        if (!isRoot && (typeof rawParentId !== 'string' || !mongoose.Types.ObjectId.isValid(rawParentId))) {
            return res.status(400).json({ message: 'Invalid parentId' });
        }

        const folders = await Folder.find({
            userId: req.user.userId,
            parentId: isRoot ? null : rawParentId,
            isTrashed: { $ne: true },
        })
            .sort({ name: 1 })
            .lean();

        res.json({ folders });
    } catch (err) {
        console.error('List folders error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders/tree — List all active folders owned by the user for nested sidebar/move tree
router.get('/tree', authMiddleware, async (req, res) => {
    try {
        const folders = await Folder.find({ userId: req.user.userId, isTrashed: { $ne: true } })
            .sort({ name: 1 })
            .select('_id name parentId createdAt updatedAt')
            .lean();
        res.json({ folders });
    } catch (err) {
        console.error('Folder tree error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/folders/:id — Get single active folder info
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Folder not found' });
        }
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: { $ne: true } }).lean();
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
        if (typeof req.body?.name !== 'string' || !req.body.name.trim()) {
            return res.status(400).json({ message: 'Folder name is required' });
        }

        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: { $ne: true } });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

        const trimmedName = req.body.name.replace(/[\u0000-\u001F\u007F]/g, '').trim();
        if (!trimmedName || trimmedName.length > 120) {
            return res.status(400).json({ message: 'Folder name must be between 1 and 120 characters' });
        }

        // Check no duplicate name in same parent
        const existing = await Folder.findOne({
            userId: req.user.userId,
            parentId: folder.parentId,
            name: trimmedName,
            isTrashed: { $ne: true },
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

// DELETE /api/folders/:id — Soft-trash folder cascade by default (?permanent=true for immediate purge)
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Folder not found' });
        }
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!folder) return res.status(404).json({ message: 'Folder not found' });

        if (req.query.permanent === 'true') {
            const freedBytes = await hardDeleteFolderCascade(folder._id, req.user.userId);
            const quota = await releaseQuotaSafely(req.user.userId, freedBytes);
            return res.json({ message: 'Folder permanently deleted', quota });
        }

        await softTrashFolderCascade(folder._id, req.user.userId, new Date());
        res.json({ message: 'Folder moved to Trash' });
    } catch (err) {
        console.error('Delete folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
