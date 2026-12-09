const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();
router.use(authMiddleware);

// Prevent API tokens from creating/revoking other API tokens
router.use((req, res, next) => {
    if (req.user?.authType === 'apiToken') {
        return res.status(403).json({ message: 'API token management requires an interactive login session' });
    }
    next();
});

// GET /api/tokens — List active (non-revoked) personal API tokens
router.get('/', async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('apiTokens').lean();
        if (!user) return res.status(404).json({ message: 'User not found' });

        const tokens = (user.apiTokens || [])
            .filter((t) => !t.revokedAt)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map((t) => ({
                _id: t._id,
                name: t.name,
                tokenPrefix: t.tokenPrefix,
                createdAt: t.createdAt,
                lastUsedAt: t.lastUsedAt,
            }));

        res.json({ tokens });
    } catch (err) {
        console.error('List tokens error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/tokens — Generate a new personal API token (plaintext shown once)
router.post('/', async (req, res) => {
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        if (name.length < 2 || name.length > 50) {
            return res.status(400).json({ message: 'Token name must be between 2 and 50 characters' });
        }

        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const activeCount = (user.apiTokens || []).filter((t) => !t.revokedAt).length;
        if (activeCount >= 10) {
            return res.status(400).json({ message: 'Maximum 10 active API tokens allowed per account' });
        }

        const rawToken = `tcdn_${crypto.randomBytes(24).toString('hex')}`;
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const tokenPrefix = `${rawToken.slice(0, 13)}...`;

        user.apiTokens.push({ name, tokenHash, tokenPrefix });
        await user.save();

        const created = user.apiTokens[user.apiTokens.length - 1];
        res.status(201).json({
            message: 'API token generated',
            token: rawToken,
            record: {
                _id: created._id,
                name: created.name,
                tokenPrefix: created.tokenPrefix,
                createdAt: created.createdAt,
                lastUsedAt: created.lastUsedAt,
            },
        });
    } catch (err) {
        console.error('Create token error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/tokens/:id — Revoke a personal API token
router.delete('/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'Token not found' });
        }

        const result = await User.updateOne(
            { _id: req.user._id, 'apiTokens._id': req.params.id, 'apiTokens.revokedAt': null },
            { $set: { 'apiTokens.$.revokedAt': new Date() } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ message: 'Active token not found' });
        }

        res.json({ message: 'API token revoked' });
    } catch (err) {
        console.error('Revoke token error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
