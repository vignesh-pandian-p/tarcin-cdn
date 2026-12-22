const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const { ensureQuotaSynced } = require('../utils/quotaHelper');

const router = express.Router();

// POST /api/auth/register — DISABLED (admin-only user creation)
router.post('/register', (req, res) => {
    return res.status(403).json({
        message: 'Public registration is disabled. Contact your administrator.',
    });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body?.password === 'string' ? req.body.password : '';

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        if (email.length > 254 || password.length > 128) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const quota = await ensureQuotaSynced(user.userId);

        const token = jwt.sign(
            {
                userId: user.userId,
                _id: user._id,
                username: user.username,
                role: user.role,
            },
            process.env.JWT_SECRET,
            { algorithm: 'HS256', expiresIn: '7d' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                usedBytes: quota?.usedBytes ?? user.usedBytes ?? 0,
                quotaBytes: quota?.quotaBytes ?? user.quotaBytes ?? 500 * 1024 * 1024,
            },
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/auth/me — current user profile & live storage quota
router.get('/me', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('_id username email userId role usedBytes quotaBytes');
        if (!user) return res.status(404).json({ message: 'User not found' });

        const quota = await ensureQuotaSynced(user.userId);
        res.json({
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                usedBytes: quota?.usedBytes ?? 0,
                quotaBytes: quota?.quotaBytes ?? 500 * 1024 * 1024,
            },
        });
    } catch (err) {
        console.error('Profile fetch error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
