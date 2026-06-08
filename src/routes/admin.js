const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const { deleteGridFSFile, deleteUserGridFSFiles } = require('../utils/gridfsHelper');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');
const Notification = require('../models/Notification');
const StorageRequest = require('../models/StorageRequest');
const Workspace = require('../models/Workspace');
const Log = require('../models/Log');
const { logAction } = require('../utils/logger');

const router = express.Router();

// All admin routes require auth + admin role
router.use(authMiddleware, adminMiddleware);

async function notifyAdminsAboutStorageReview({ io, type, title, message, metadata, storageRequest }) {
    const admins = await User.find({ role: 'admin' }, 'userId');
    const notifications = await Promise.all(
        admins.map((admin) => Notification.create({
            userId: admin.userId,
            title,
            message,
            type,
            metadata
        }))
    );

    if (io) {
        for (const notif of notifications) {
            io.to(notif.userId).emit('NOTIFICATION_ADDED', notif);
            if (storageRequest) {
                io.to(notif.userId).emit('STORAGE_REQUEST_UPDATED', storageRequest);
            }
        }
    }
}

// ─── GET /api/admin/logs — fetch activity logs ───────────────────────────────
router.get('/logs', async (req, res) => {
    try {
        const logs = await Log.find().sort({ timestamp: -1 }).limit(1000);
        res.json(logs);
    } catch (err) {
        console.error('Admin fetch logs error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── GET /api/admin/system-stats — aggregate system metrics ───────────────────
router.get('/system-stats', async (req, res) => {
    try {
        const totalWorkspaces = await Workspace.countDocuments();
        
        // Count total shared files using aggregate or simple count
        const totalSharedFiles = await Asset.countDocuments({ workspaceId: { $ne: null } });
        
        res.json({
            totalWorkspaces,
            totalSharedFiles,
        });
    } catch (err) {
        console.error('Admin system stats error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── GET /api/admin/users — list all users with asset count ───────────────────
router.get('/users', async (req, res) => {
    try {
        const users = await User.find({}, '-password').sort({ createdAt: -1 });

        // Attach asset count per user
        const usersWithCount = await Promise.all(
            users.map(async (u) => {
                const fileCount = await Asset.countDocuments({ userId: u.userId });
                return {
                    _id: u._id,
                    username: u.username,
                    email: u.email,
                    userId: u.userId,
                    role: u.role,
                    createdAt: u.createdAt,
                    fileCount,
                    usedBytes: u.usedBytes || 0,
                    quotaBytes: u.quotaBytes || (500 * 1024 * 1024),
                };
            })
        );

        res.json(usersWithCount);
    } catch (err) {
        console.error('Admin list users error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/users — create a new user ────────────────────────────────
router.post('/users', async (req, res) => {
    try {
        const { username, email, password, role } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({ message: 'Username, email, and password are required' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const existing = await User.findOne({ $or: [{ email }, { username }] });
        if (existing) {
            return res.status(409).json({ message: 'Username or email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const userId = uuidv4();
        const assignedRole = role === 'admin' ? 'admin' : 'user';

        const user = new User({ username, email, password: hashedPassword, userId, role: assignedRole });
        await user.save();

        res.status(201).json({
            message: 'User created successfully',
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                createdAt: user.createdAt,
                fileCount: 0,
            },
        });
    } catch (err) {
        console.error('Admin create user error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── PUT /api/admin/users/:id/password — reset a user's password ──────────────
router.put('/users/:id/password', async (req, res) => {
    try {
        const { password } = req.body;
        if (!password || password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.password = await bcrypt.hash(password, 12);
        await user.save();

        res.json({ message: 'Password updated successfully' });
    } catch (err) {
        console.error('Admin reset password error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── DELETE /api/admin/users/:id — delete user + all their data ───────────────
router.delete('/users/:id', async (req, res) => {
    try {
        // Prevent self-deletion
        if (req.params.id === String(req.user._id)) {
            return res.status(400).json({ message: 'You cannot delete your own account' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Delete all assets from DB
        await Asset.deleteMany({ userId: user.userId });

        // Delete all folders from DB
        await Folder.deleteMany({ userId: user.userId });

        // Delete all GridFS files for this user
        await deleteUserGridFSFiles(user.userId);

        // Delete user
        await User.findByIdAndDelete(req.params.id);

        res.json({ message: `User "${user.username}" deleted successfully` });
    } catch (err) {
        console.error('Admin delete user error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── PUT /api/admin/users/:id/quota — update a user's storage quota ───────────
router.put('/users/:id/quota', async (req, res) => {
    try {
        const { quotaBytes } = req.body;
        if (quotaBytes === undefined || typeof quotaBytes !== 'number' || quotaBytes < 0) {
            return res.status(400).json({ message: 'Valid quotaBytes is required' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.quotaBytes = quotaBytes;
        await user.save();

        res.json({
            message: 'Quota updated successfully',
            quotaBytes: user.quotaBytes,
        });
    } catch (err) {
        console.error('Admin update quota error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/users/:id/recalculate — recalculate storage for one user ──
router.post('/users/:id/recalculate', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Sum sizes of all NON-trashed assets in DB for this user
        const result = await Asset.aggregate([
            { $match: { userId: user.userId, isTrashed: { $ne: true } } },
            { $group: { _id: null, total: { $sum: '$size' } } }
        ]);
        const realUsedBytes = result[0]?.total || 0;

        await User.findByIdAndUpdate(req.params.id, { $set: { usedBytes: realUsedBytes } });

        res.json({
            message: `Storage recalculated for ${user.username}`,
            userId: user.userId,
            usedBytes: realUsedBytes,
        });
    } catch (err) {
        console.error('Recalculate storage error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/recalculate-all — recalculate storage for ALL users ──────
router.post('/recalculate-all', async (req, res) => {
    try {
        const users = await User.find({});
        const results = [];

        for (const user of users) {
            const agg = await Asset.aggregate([
                { $match: { userId: user.userId, isTrashed: { $ne: true } } },
                { $group: { _id: null, total: { $sum: '$size' } } }
            ]);
            const realUsedBytes = agg[0]?.total || 0;
            await User.findByIdAndUpdate(user._id, { $set: { usedBytes: realUsedBytes } });
            results.push({ username: user.username, userId: user.userId, usedBytes: realUsedBytes });
        }

        res.json({ message: `Recalculated storage for ${results.length} user(s)`, results });
    } catch (err) {
        console.error('Recalculate all storage error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── GET /api/admin/workspaces — list all workspaces ──────────────────────────
router.get('/workspaces', async (req, res) => {
    try {
        const workspaces = await Workspace.find().sort({ createdAt: -1 });
        const populated = await Promise.all(workspaces.map(async (ws) => {
            const memberDetails = await Promise.all(ws.members.map(async (m) => {
                const user = await User.findOne({ userId: m.userId });
                return {
                    ...m.toObject(),
                    user: user ? { username: user.username, email: user.email } : null
                };
            }));
            
            const fileCount = await Asset.countDocuments({ workspaceId: ws._id });
            const totalSize = await Asset.aggregate([
                { $match: { workspaceId: ws._id } },
                { $group: { _id: null, total: { $sum: '$size' } } }
            ]);

            return {
                ...ws.toObject(),
                members: memberDetails,
                fileCount,
                totalSize: totalSize[0]?.total || 0,
            };
        }));
        
        res.json(populated);
    } catch (err) {
        console.error('Admin list workspaces error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── DELETE /api/admin/workspaces/:id — global delete ─────────────────────────
router.delete('/workspaces/:id', async (req, res) => {
    try {
        const workspace = await Workspace.findById(req.params.id);
        if (!workspace) return res.status(404).json({ message: 'Workspace not found' });
        
        const workspaceId = workspace._id;
        const memberUserIds = workspace.members.map(m => m.userId);

        // 1. Find all assets
        const assets = await Asset.find({ workspaceId });

        // 2. Cascade delete files and update quotas
        const quotaDeltas = {};
        for (const asset of assets) {
            if (!quotaDeltas[asset.userId]) quotaDeltas[asset.userId] = 0;
            quotaDeltas[asset.userId] += asset.size;

            await deleteGridFSFile(asset.filename);
        }

        for (const [userId, bytes] of Object.entries(quotaDeltas)) {
            await User.updateOne({ userId }, { $inc: { usedBytes: -bytes } });
        }

        // 3. Clear DB
        await Asset.deleteMany({ workspaceId });
        await Folder.deleteMany({ workspaceId });

        // 4. Delete Workspace
        await Workspace.findByIdAndDelete(workspaceId);

        res.json({ message: `Workspace "${workspace.name}" and all content deleted` });

        // 5. Notify all members individually via their personal rooms
        const io = req.app.get('io');
        memberUserIds.forEach(uid => {
            io.to(uid).emit('WORKSPACE_DELETED', workspaceId.toString());
        });
        // Also notify the general room for anyone currently in it
        io.to(workspaceId.toString()).emit('WORKSPACE_DELETED', workspaceId.toString());

    } catch (err) {
        console.error('Admin delete workspace error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/users/:id/2fa/reset — reset a user's 2FA ───────────────
router.post('/users/:id/2fa/reset', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.twoFactorSecret = undefined;
        user.twoFactorTempSecret = undefined;
        user.twoFactorSetupCompleted = false;
        await user.save();

        res.json({ message: `2FA reset for user "${user.username}"` });
    } catch (err) {
        console.error('Admin reset 2FA error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── GET /api/admin/storage-requests ──────────────────────────────────────────
router.get('/storage-requests', async (req, res) => {
    try {
        const requests = await StorageRequest.find().sort({ createdAt: -1 });
        res.json(requests);
    } catch (err) {
        console.error('Admin list storage requests error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/storage-requests/:id/approve ──────────────────────────────
router.post('/storage-requests/:id/approve', async (req, res) => {
    try {
        const storageReq = await StorageRequest.findById(req.params.id);
        if (!storageReq) {
            return res.status(404).json({ message: 'Storage request not found.' });
        }
        if (storageReq.status !== 'Pending') {
            return res.status(400).json({ message: 'Request is already processed.' });
        }

        const user = await User.findOne({ userId: storageReq.userId });
        if (!user) {
            return res.status(404).json({ message: 'Requesting user not found.' });
        }

        const approvedMB = req.body.approvedMB ? Number(req.body.approvedMB) : storageReq.requestedQuotaMB;
        const reviewer = req.user?.username || req.user?.userId || 'admin';

        if (!Number.isInteger(approvedMB) || approvedMB <= 0) {
            return res.status(400).json({ message: 'Approved quota must be a valid positive integer in MB.' });
        }

        user.quotaBytes += approvedMB * 1024 * 1024;
        await user.save();

        storageReq.status = 'Approved';
        storageReq.approvedQuotaMB = approvedMB;
        storageReq.reviewedAt = new Date();
        storageReq.reviewedBy = req.user?.userId || 'admin';
        if (req.body.reason && req.body.reason.trim()) {
            storageReq.adminRemarks = req.body.reason.trim();
        }
        await storageReq.save();

        const io = req.app.get('io');
        const adminMessage = `${user.username}'s storage request was approved.\n\nRequested Quota: ${storageReq.requestedQuotaMB} MB\nApproved Quota: ${approvedMB} MB\nReviewed By: ${reviewer}\nReviewed On: ${storageReq.reviewedAt.toLocaleString()}${storageReq.adminRemarks ? `\n\nAdmin Remarks: ${storageReq.adminRemarks}` : ''}`;

        // Notify the user of approval
        const userNotif = await Notification.create({
            userId: user.userId,
            title: 'Storage Request Approved',
            message: `Your storage increase request has been approved.\n\nRequested Quota: ${storageReq.requestedQuotaMB} MB\nApproved Quota: ${approvedMB} MB\nApproved On: ${storageReq.reviewedAt.toLocaleString()}${storageReq.adminRemarks ? `\n\nAdmin Remarks: ${storageReq.adminRemarks}` : ''}\n\nYour storage quota has been updated successfully.`,
            type: 'STORAGE_APPROVED',
            metadata: {
                storageRequestId: storageReq._id,
                currentQuotaMB: storageReq.currentQuotaMB,
                requestedMB: storageReq.requestedQuotaMB,
                approvedMB,
                requestedAt: storageReq.createdAt,
                reviewedAt: storageReq.reviewedAt,
                status: storageReq.status
            }
        });

        await notifyAdminsAboutStorageReview({
            io,
            type: 'STORAGE_APPROVED',
            title: 'Storage Request Approved',
            message: adminMessage,
            metadata: {
                storageRequestId: storageReq._id,
                user: user.username,
                currentQuotaMB: storageReq.currentQuotaMB,
                requestedMB: storageReq.requestedQuotaMB,
                approvedMB,
                requestedAt: storageReq.createdAt,
                reviewedAt: storageReq.reviewedAt,
                reviewedBy: reviewer,
                status: storageReq.status
            },
            storageRequest: storageReq
        });

        if (io) {
            io.to(user.userId).emit('NOTIFICATION_ADDED', userNotif);
            io.to(user.userId).emit('STORAGE_UPDATED', { quotaBytes: user.quotaBytes });
            io.to(user.userId).emit('STORAGE_REQUEST_UPDATED', storageReq);
        }

        await logAction(req.user, 'STORAGE_APPROVED', `Approved ${approvedMB} MB for ${user.username}. Remarks: ${storageReq.adminRemarks || 'None'}`, req);

        res.json({ message: 'Storage request approved successfully.', request: storageReq });
    } catch (err) {
        console.error('Approve storage error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/storage-requests/:id/reject ───────────────────────────────
router.post('/storage-requests/:id/reject', async (req, res) => {
    try {
        const storageReq = await StorageRequest.findById(req.params.id);
        if (!storageReq) {
            return res.status(404).json({ message: 'Storage request not found.' });
        }
        if (storageReq.status !== 'Pending') {
            return res.status(400).json({ message: 'Request is already processed.' });
        }

        storageReq.status = 'Rejected';
        storageReq.reviewedAt = new Date();
        storageReq.reviewedBy = req.user?.userId || 'admin';
        if (req.body.reason && req.body.reason.trim()) {
            storageReq.adminRemarks = req.body.reason.trim();
        }
        await storageReq.save();

        const user = await User.findOne({ userId: storageReq.userId });
        const io = req.app.get('io');
        const reviewer = req.user?.username || req.user?.userId || 'admin';
        const adminMessage = `${storageReq.username}'s storage request was rejected.\n\nRequested Quota: ${storageReq.requestedQuotaMB} MB\nReviewed By: ${reviewer}\nReviewed On: ${storageReq.reviewedAt.toLocaleString()}${storageReq.adminRemarks ? `\n\nAdmin Remarks: ${storageReq.adminRemarks}` : ''}`;

        if (user) {
            // Notify the user of denial
            const userNotif = await Notification.create({
                userId: user.userId,
                title: 'Storage Request Denied',
                message: `We regret to inform you that your storage increase request has been denied.\n\nRequested Quota: ${storageReq.requestedQuotaMB} MB\n\nFor further clarification, please contact your administrator.\n\nDate: ${storageReq.reviewedAt.toLocaleString()}${storageReq.adminRemarks ? `\n\nAdmin Remarks: ${storageReq.adminRemarks}` : ''}`,
                type: 'STORAGE_REJECTED',
                metadata: {
                    storageRequestId: storageReq._id,
                    currentQuotaMB: storageReq.currentQuotaMB,
                    requestedMB: storageReq.requestedQuotaMB,
                    requestedAt: storageReq.createdAt,
                    reviewedAt: storageReq.reviewedAt,
                    status: storageReq.status
                }
            });

            if (io) {
                io.to(user.userId).emit('NOTIFICATION_ADDED', userNotif);
                io.to(user.userId).emit('STORAGE_REQUEST_UPDATED', storageReq);
            }
        }

        await notifyAdminsAboutStorageReview({
            io,
            type: 'STORAGE_REJECTED',
            title: 'Storage Request Rejected',
            message: adminMessage,
            metadata: {
                storageRequestId: storageReq._id,
                user: storageReq.username,
                currentQuotaMB: storageReq.currentQuotaMB,
                requestedMB: storageReq.requestedQuotaMB,
                requestedAt: storageReq.createdAt,
                reviewedAt: storageReq.reviewedAt,
                reviewedBy: reviewer,
                status: storageReq.status
            },
            storageRequest: storageReq
        });

        await logAction(req.user, 'STORAGE_REJECTED', `Rejected storage request for ${storageReq.username}. Remarks: ${storageReq.adminRemarks || 'None'}`, req);

        res.json({ message: 'Storage request rejected.', request: storageReq });
    } catch (err) {
        console.error('Reject storage error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── DELETE /api/admin/storage-requests/:id ────────────────────────────────────
router.delete('/storage-requests/:id', async (req, res) => {
    try {
        const storageReq = await StorageRequest.findById(req.params.id);
        if (!storageReq) {
            return res.status(404).json({ message: 'Storage request not found.' });
        }
        if (storageReq.status === 'Pending') {
            return res.status(400).json({ message: 'Cannot delete pending requests.' });
        }

        await StorageRequest.deleteOne({ _id: req.params.id });
        res.json({ message: 'Storage request deleted.' });
    } catch (err) {
        console.error('Delete storage request error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
