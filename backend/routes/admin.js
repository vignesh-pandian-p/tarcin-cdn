const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Image = require('../models/Image');
const Folder = require('../models/Folder');
const AssetVersion = require('../models/AssetVersion');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');
const { resolveSafePath } = require('../utils/fileSecurity');
const { DEFAULT_QUOTA_BYTES } = require('../utils/quotaHelper');

const router = express.Router();
const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// All admin routes require auth + admin role
router.use(authMiddleware, adminMiddleware);

// ─── GET /api/admin/users — list all users with image count & storage usage ──
router.get('/users', async (req, res) => {
    try {
        const [users, usageStats] = await Promise.all([
            User.find({}, '-password').sort({ createdAt: -1 }).lean(),
            Image.aggregate([
                {
                    $group: {
                        _id: '$userId',
                        imageCount: { $sum: 1 },
                        totalBytes: { $sum: '$size' },
                    },
                },
            ]),
        ]);

        const statsByUserId = new Map(
            usageStats.map((s) => [s._id, { imageCount: s.imageCount, totalBytes: s.totalBytes }])
        );

        const usersWithStats = users.map((u) => {
            const stats = statsByUserId.get(u.userId) || { imageCount: 0, totalBytes: 0 };
            return {
                _id: u._id,
                username: u.username,
                email: u.email,
                userId: u.userId,
                role: u.role,
                createdAt: u.createdAt,
                imageCount: stats.imageCount,
                totalBytes: stats.totalBytes,
                usedBytes: u.usedBytes ?? stats.totalBytes,
                quotaBytes: u.quotaBytes || DEFAULT_QUOTA_BYTES,
            };
        });

        res.json(usersWithStats);
    } catch (err) {
        console.error('Admin list users error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/admin/users — create a new user ────────────────────────────────
router.post('/users', async (req, res) => {
    try {
        const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        const role = req.body?.role;

        if (!username || !email || !password) {
            return res.status(400).json({ message: 'Username, email, and password are required' });
        }
        if (username.length < 3 || username.length > 50) {
            return res.status(400).json({ message: 'Username must be between 3 and 50 characters' });
        }
        if (email.length > 254 || !EMAIL_REGEX.test(email)) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
        }
        if (password.length < 6 || password.length > 128) {
            return res.status(400).json({ message: 'Password must be between 6 and 128 characters' });
        }
        if (role !== undefined && role !== 'admin' && role !== 'user') {
            return res.status(400).json({ message: 'Role must be either "user" or "admin"' });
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

        // Create per-user upload folder
        const userFolder = resolveSafePath(UPLOADS_ROOT, userId);
        if (!fs.existsSync(userFolder)) {
            fs.mkdirSync(userFolder, { recursive: true });
        }

        res.status(201).json({
            message: 'User created successfully',
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                createdAt: user.createdAt,
                imageCount: 0,
                totalBytes: 0,
                usedBytes: 0,
                quotaBytes: user.quotaBytes || DEFAULT_QUOTA_BYTES,
            },
        });
    } catch (err) {
        console.error('Admin create user error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── PATCH /api/admin/users/:id/quota — update a user's storage quota ─────────
router.patch('/users/:id/quota', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'User not found' });
        }

        const quotaBytes = Number(req.body?.quotaBytes);
        const MIN_QUOTA = 10 * 1024 * 1024; // 10 MB minimum
        const MAX_QUOTA = 1024 * 1024 * 1024 * 1024; // 1 TB maximum
        if (!Number.isFinite(quotaBytes) || quotaBytes < MIN_QUOTA || quotaBytes > MAX_QUOTA) {
            return res.status(400).json({ message: 'Quota must be between 10 MB and 1 TB' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.quotaBytes = Math.round(quotaBytes);
        await user.save();

        res.json({
            message: 'Storage quota updated',
            user: {
                _id: user._id,
                quotaBytes: user.quotaBytes,
            },
        });
    } catch (err) {
        console.error('Admin update quota error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── PATCH /api/admin/users/:id/role — update a user's role ──────────────────
router.patch('/users/:id/role', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (req.params.id === String(req.user._id)) {
            return res.status(400).json({ message: 'You cannot change your own role' });
        }

        const role = req.body?.role;
        if (role !== 'admin' && role !== 'user') {
            return res.status(400).json({ message: 'Role must be either "user" or "admin"' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.role = role;
        await user.save();

        res.json({
            message: `Role updated to "${role}"`,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                createdAt: user.createdAt,
            },
        });
    } catch (err) {
        console.error('Admin update role error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── PUT /api/admin/users/:id/password — reset a user's password ──────────────
router.put('/users/:id/password', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'User not found' });
        }

        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!password || password.length < 6 || password.length > 128) {
            return res.status(400).json({ message: 'Password must be between 6 and 128 characters' });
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
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Prevent self-deletion
        if (req.params.id === String(req.user._id)) {
            return res.status(400).json({ message: 'You cannot delete your own account' });
        }

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Delete all images, versions, and folders from DB
        await Image.deleteMany({ userId: user.userId });
        await AssetVersion.deleteMany({ userId: user.userId });
        await Folder.deleteMany({ userId: user.userId });

        // Delete upload folder and cached transforms from disk
        const userFolder = resolveSafePath(UPLOADS_ROOT, String(user.userId));
        if (fs.existsSync(userFolder)) {
            fs.rmSync(userFolder, { recursive: true, force: true });
        }
        const userTxCache = resolveSafePath(UPLOADS_ROOT, '.tx-cache', String(user.userId));
        if (fs.existsSync(userTxCache)) {
            fs.rmSync(userTxCache, { recursive: true, force: true });
        }

        // Delete user
        await User.findByIdAndDelete(req.params.id);

        res.json({ message: `User "${user.username}" deleted successfully` });
    } catch (err) {
        console.error('Admin delete user error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
