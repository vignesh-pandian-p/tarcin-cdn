const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const Folder = require('../models/Folder');
const Image = require('../models/Image');
const {
    hardDeleteImageDoc,
    hardDeleteFolderCascade,
    restoreFolderCascade,
    releaseQuotaSafely,
} = require('../utils/trashHelper');

const router = express.Router();
router.use(authMiddleware);

// GET /api/trash — List top-level trashed folders & images with original location paths
router.get('/', async (req, res) => {
    try {
        const userId = req.user.userId;
        const [allTrashedFolders, allTrashedImages, allUserFolders] = await Promise.all([
            Folder.find({ userId, isTrashed: true }).sort({ trashedAt: -1 }).lean(),
            Image.find({ userId, isTrashed: true }).sort({ trashedAt: -1 }).lean(),
            Folder.find({ userId }).select('_id name parentId').lean(),
        ]);

        const trashedFolderIds = new Set(allTrashedFolders.map((f) => String(f._id)));
        const folderMap = new Map(allUserFolders.map((f) => [String(f._id), f]));

        function buildLocationPath(parentId) {
            if (!parentId) return 'Root';
            const parts = [];
            const seen = new Set();
            let cur = folderMap.get(String(parentId));
            while (cur && !seen.has(String(cur._id))) {
                seen.add(String(cur._id));
                parts.unshift(cur.name);
                cur = cur.parentId ? folderMap.get(String(cur.parentId)) : null;
            }
            return parts.length > 0 ? `Root / ${parts.join(' / ')}` : 'Root';
        }

        const folders = allTrashedFolders
            .filter((f) => !f.parentId || !trashedFolderIds.has(String(f.parentId)))
            .map((f) => ({ ...f, originalPath: buildLocationPath(f.parentId) }));

        const images = allTrashedImages
            .filter((img) => !img.folderId || !trashedFolderIds.has(String(img.folderId)))
            .map((img) => ({ ...img, originalPath: buildLocationPath(img.folderId) }));

        res.json({ folders, images });
    } catch (err) {
        console.error('List trash error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/trash/images/:id/restore
router.post('/images/:id/restore', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Trashed image not found' });
        }

        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: true });
        if (!image) return res.status(404).json({ message: 'Trashed image not found' });

        // If parent folder was deleted or is still trashed, restore image into Root
        if (image.folderId) {
            const parent = await Folder.findOne({
                _id: image.folderId,
                userId: req.user.userId,
                isTrashed: { $ne: true },
            }).select('_id');
            if (!parent) {
                image.folderId = null;
            }
        }

        image.isTrashed = false;
        image.trashedAt = null;
        await image.save();

        res.json({ message: 'Image restored', image });
    } catch (err) {
        console.error('Restore image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/trash/folders/:id/restore
router.post('/folders/:id/restore', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Trashed folder not found' });
        }

        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: true });
        if (!folder) return res.status(404).json({ message: 'Trashed folder not found' });

        let targetParentId = folder.parentId;
        if (targetParentId) {
            const parent = await Folder.findOne({
                _id: targetParentId,
                userId: req.user.userId,
                isTrashed: { $ne: true },
            }).select('_id');
            if (!parent) targetParentId = null;
        }

        // Avoid name collision with active folder in targetParentId
        const conflict = await Folder.findOne({
            userId: req.user.userId,
            parentId: targetParentId,
            name: folder.name,
            isTrashed: { $ne: true },
            _id: { $ne: folder._id },
        }).select('_id');

        if (conflict) {
            folder.name = `${folder.name} (Restored)`;
        }
        folder.parentId = targetParentId;
        await folder.save();

        await restoreFolderCascade(folder._id, req.user.userId);
        res.json({ message: 'Folder restored', folder });
    } catch (err) {
        console.error('Restore folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/images/:id — Permanently delete single trashed image
router.delete('/images/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Trashed image not found' });
        }
        const image = await Image.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: true });
        if (!image) return res.status(404).json({ message: 'Trashed image not found' });

        const freedBytes = await hardDeleteImageDoc(image);
        const quota = await releaseQuotaSafely(req.user.userId, freedBytes);
        res.json({ message: 'Image permanently deleted', quota });
    } catch (err) {
        console.error('Permanent delete image error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/folders/:id — Permanently delete trashed folder cascade
router.delete('/folders/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Trashed folder not found' });
        }
        const folder = await Folder.findOne({ _id: req.params.id, userId: req.user.userId, isTrashed: true });
        if (!folder) return res.status(404).json({ message: 'Trashed folder not found' });

        const freedBytes = await hardDeleteFolderCascade(folder._id, req.user.userId);
        const quota = await releaseQuotaSafely(req.user.userId, freedBytes);
        res.json({ message: 'Folder permanently deleted', quota });
    } catch (err) {
        console.error('Permanent delete folder error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/trash/empty — Permanently delete all trashed items for user
router.delete('/empty', async (req, res) => {
    try {
        const userId = req.user.userId;
        const [trashedFolders, trashedImages] = await Promise.all([
            Folder.find({ userId, isTrashed: true }).select('_id parentId').lean(),
            Image.find({ userId, isTrashed: true }),
        ]);

        const trashedFolderIds = new Set(trashedFolders.map((f) => String(f._id)));
        const topFolders = trashedFolders.filter((f) => !f.parentId || !trashedFolderIds.has(String(f.parentId)));
        const looseImages = trashedImages.filter((img) => !img.folderId || !trashedFolderIds.has(String(img.folderId)));

        let freedBytes = 0;
        for (const f of topFolders) {
            freedBytes += await hardDeleteFolderCascade(f._id, userId);
        }
        for (const img of looseImages) {
            freedBytes += await hardDeleteImageDoc(img);
        }

        const quota = await releaseQuotaSafely(userId, freedBytes);
        res.json({ message: 'Trash emptied', freedBytes, quota });
    } catch (err) {
        console.error('Empty trash error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
