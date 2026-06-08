const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

// Keep ONLY ONE instance of User and the middleware
const User = require('../models/User');
const Notification = require('../models/Notification');
const StorageRequest = require('../models/StorageRequest');
const authMiddleware = require('../middleware/auth');

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { encrypt, decrypt } = require('../utils/cryptoUtils');
const loginLimiter = require('../middleware/loginLimiter');
const { logAction } = require('../utils/logger');

const router = express.Router();

function hashApiToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function serializeApiToken(token) {
    return {
        _id: token._id,
        name: token.name,
        tokenPrefix: token.tokenPrefix,
        createdAt: token.createdAt,
        lastUsedAt: token.lastUsedAt,
        revokedAt: token.revokedAt,
    };
}

// POST /api/auth/register — DISABLED (admin-only user creation)
router.post('/register', (req, res) => {
    return res.status(403).json({
        message: 'Public registration is disabled. Contact your administrator.',
    });
});

const cacheMiddleware = require('../middleware/cacheMiddleware');

// GET /api/auth/me - Sync current user profile
router.get('/me', authMiddleware, cacheMiddleware(1800, (req) => `cache:user:${req.user.userId}`), async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.user.userId });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({
            user: {
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                usedBytes: user.usedBytes || 0,
                quotaBytes: user.quotaBytes || (500 * 1024 * 1024),
            }
        });
    } catch (err) {
        console.error('Fetch me error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/auth/api-tokens — List current user's API tokens
router.get('/api-tokens', authMiddleware, async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const tokens = (user.apiTokens || [])
            .filter(token => !token.revokedAt)
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(serializeApiToken);

        res.json({ tokens });
    } catch (err) {
        console.error('List API tokens error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/auth/api-tokens — Create API token. Raw token is shown once.
router.post('/api-tokens', authMiddleware, async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const name = (req.body.name || 'CLI token').trim().slice(0, 80);
        
        // Check for existing active token with the same name
        const existingToken = user.apiTokens.find(t => t.name === name && !t.revokedAt);
        if (existingToken) {
            return res.status(400).json({ message: 'An active API token with this name already exists' });
        }

        const rawToken = `tcdn_${crypto.randomBytes(32).toString('hex')}`;
        const tokenPrefix = `${rawToken.slice(0, 12)}...`;
        const tokenHash = hashApiToken(rawToken);

        user.apiTokens.push({
            name,
            tokenHash,
            tokenPrefix,
        });
        await user.save();
        
        await logAction(user, 'Token Created', `Created token named: ${name}`, req);

        const createdToken = user.apiTokens[user.apiTokens.length - 1];
        res.status(201).json({
            token: rawToken,
            apiToken: serializeApiToken(createdToken),
        });
    } catch (err) {
        console.error('Create API token error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// DELETE /api/auth/api-tokens/:tokenId — Revoke API token
router.delete('/api-tokens/:tokenId', authMiddleware, async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const token = user.apiTokens.id(req.params.tokenId);
        if (!token || token.revokedAt) {
            return res.status(404).json({ message: 'API token not found' });
        }

        const tokenName = token.name;
        token.revokedAt = new Date();
        await user.save();

        await logAction(user, 'Token Revoked', `Revoked token named: ${tokenName}`, req);

        res.json({ message: 'API token revoked' });
    } catch (err) {
        console.error('Revoke API token error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/auth/logout — Log out event
router.post('/logout', authMiddleware, async (req, res) => {
    try {
        const user = await User.findOne({ userId: req.user.userId });
        if (user) {
            await logAction(user, 'Logged out', 'User logged out', req);
        }
        res.json({ message: 'Logged out' });
    } catch (err) {
        console.error('Logout error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;
        const ip = req.ip || req.connection.remoteAddress;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email });

        // Logic for failed attempt (to be used below)
        const handleFailedAttempt = async (targetUser) => {
            // Log failure
            console.warn(`[AUTH] Failed login attempt for ${email} from IP ${ip}`);

            if (targetUser) {
                targetUser.failedLoginAttempts += 1;
                const remainingAttempts = Math.max(0, 5 - targetUser.failedLoginAttempts);
                
                if (targetUser.failedLoginAttempts >= 5) {
                    targetUser.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // Lock for 15 mins
                    console.warn(`[AUTH] Account locked: ${email} for 15 minutes`);
                    await targetUser.save();
                    
                    // Anti-bot delay
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    return res.status(403).json({ message: 'Invalid password. Account temporarily locked for 15 minutes.' });
                }
                
                await targetUser.save();
                
                // Anti-bot delay
                await new Promise(resolve => setTimeout(resolve, 1000));
                return res.status(401).json({ message: `Invalid email or password. ${remainingAttempts} attempts remaining.` });
            }

            // Anti-bot delay (for non-existent users)
            await new Promise(resolve => setTimeout(resolve, 1000));
            return res.status(401).json({ message: 'Invalid email or password' });
        };

        if (!user) {
            return await handleFailedAttempt(null);
        }

        // STEP 1: Check if account is locked
        if (user.lockUntil && user.lockUntil > Date.now()) {
            const remainingMs = user.lockUntil - Date.now();
            const minutes = Math.floor(remainingMs / 60000);
            const seconds = Math.floor((remainingMs % 60000) / 1000);
            return res.status(403).json({ 
                message: `Account temporarily locked. Try again in ${minutes}m ${seconds}s.` 
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return await handleFailedAttempt(user);
        }

        // STEP 4: Success - Reset lock status
        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        await user.save();

        // Check 2FA Status
        if (!user.twoFactorSetupCompleted) {
            // First time login - Setup Required
            const tempToken = jwt.sign(
                { userId: user.userId, isPending2FA: true, setupRequired: true },
                process.env.JWT_SECRET,
                { expiresIn: '5m' }
            );
            return res.json({
                requires2FASetup: true,
                tempToken,
                user: {
                    username: user.username,
                    email: user.email,
                    userId: user.userId,
                }
            });
        }

        // Setup already done - Normal 2FA Required
        const tempToken = jwt.sign(
            { userId: user.userId, isPending2FA: true },
            process.env.JWT_SECRET,
            { expiresIn: '5m' }
        );
        
        return res.json({
            requires2FA: true,
            tempToken,
            user: {
                username: user.username,
                email: user.email,
                userId: user.userId,
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/auth/2fa/setup
router.post('/2fa/setup', async (req, res) => {
    try {
        const { tempToken } = req.body;
        if (!tempToken) return res.status(400).json({ message: 'Temporary token required' });

        const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        if (!decoded.isPending2FA || !decoded.setupRequired) {
            return res.status(401).json({ message: 'Invalid session for 2FA setup' });
        }

        const user = await User.findOne({ userId: decoded.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Generate TOTP Secret
        const secret = speakeasy.generateSecret({
            name: `TarcinCDN (${user.email})`,
            issuer: 'TarcinCDN'
        });

        // Save temporary secret (encrypted)
        user.twoFactorTempSecret = encrypt(secret.base32);
        await user.save();

        // Generate QR Code
        const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

        res.json({
            message: '2FA setup initiated',
            qrCode: qrCodeUrl,
            manualKey: secret.base32
        });
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Setup session expired. Please login again.' });
        }
        console.error('2FA Setup error:', err);
        res.status(500).json({ message: 'Server error during 2FA setup' });
    }
});

// POST /api/auth/2fa/verify-setup
router.post('/2fa/verify-setup', loginLimiter, async (req, res) => {
    try {
        const { tempToken, otpCode } = req.body;
        if (!tempToken || !otpCode) {
            return res.status(400).json({ message: 'Token and OTP code are required' });
        }

        const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        const user = await User.findOne({ userId: decoded.userId });
        if (!user || !user.twoFactorTempSecret) {
            return res.status(401).json({ message: 'Invalid setup session' });
        }

        const decryptedSecret = decrypt(user.twoFactorTempSecret);
        const verified = speakeasy.totp.verify({
            secret: decryptedSecret,
            encoding: 'base32',
            token: otpCode,
            window: 1 // Allow 30s clock drift
        });

        if (!verified) {
            return res.status(400).json({ message: 'Invalid OTP code' });
        }

        // Activate 2FA
        user.twoFactorSecret = user.twoFactorTempSecret;
        user.twoFactorTempSecret = undefined;
        user.twoFactorSetupCompleted = true;
        await user.save();

        // Issue full token
        const token = jwt.sign(
            { userId: user.userId, _id: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        await logAction(user, 'Logged in', 'Successfully completed 2FA setup and logged in', req);

        res.json({
            message: '2FA activated successfully',
            token,
            user: {
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                usedBytes: user.usedBytes || 0,
                quotaBytes: user.quotaBytes || (500 * 1024 * 1024),
            }
        });
    } catch (err) {
        console.error('2FA Verify Setup error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/auth/2fa/login
router.post('/2fa/login', loginLimiter, async (req, res) => {
    try {
        const { tempToken, otpCode } = req.body;
        if (!tempToken || !otpCode) {
            return res.status(400).json({ message: 'Token and OTP code are required' });
        }

        const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        if (!decoded.isPending2FA) {
            return res.status(401).json({ message: 'Invalid login session' });
        }

        const user = await User.findOne({ userId: decoded.userId });
        if (!user || !user.twoFactorSecret) {
            return res.status(401).json({ message: 'User not found or 2FA not set up' });
        }

        const decryptedSecret = decrypt(user.twoFactorSecret);
        const verified = speakeasy.totp.verify({
            secret: decryptedSecret,
            encoding: 'base32',
            token: otpCode,
            window: 1
        });

        if (!verified) {
            // Log failed attempt (Optional security enhancement)
            console.warn(`Failed 2FA attempt for user: ${user.email}`);
            return res.status(400).json({ message: 'Invalid OTP code' });
        }

        // Issue full token
        const token = jwt.sign(
            { userId: user.userId, _id: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        await logAction(user, 'Logged in', 'Successfully logged in with 2FA', req);

        res.json({
            message: 'Login successful',
            token,
            user: {
                username: user.username,
                email: user.email,
                userId: user.userId,
                role: user.role,
                usedBytes: user.usedBytes || 0,
                quotaBytes: user.quotaBytes || (500 * 1024 * 1024),
            }
        });
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Login session expired. Please login again.' });
        }
        console.error('2FA Login error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── POST /api/auth/request-storage ────────────────────────────────────────────────
// Allows a user to request additional storage quota.
router.post('/request-storage', authMiddleware, async (req, res) => {
    try {
        const { amountMB, reason } = req.body;
        if (!amountMB || isNaN(amountMB) || amountMB <= 0 || !Number.isInteger(Number(amountMB))) {
            return res.status(400).json({ message: 'Valid positive integer in MB is required.' });
        }

        // Prevent duplicate pending requests
        const existingPending = await StorageRequest.findOne({ userId: req.user.userId, status: 'Pending' });
        if (existingPending) {
            return res.status(400).json({ message: 'You already have a pending storage request.' });
        }

        const user = await User.findOne({ userId: req.user.userId });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const currentQuotaMB = Math.floor(user.quotaBytes / (1024 * 1024));

        const storageReq = await StorageRequest.create({
            userId: user.userId,
            username: user.username,
            currentQuotaMB,
            requestedQuotaMB: Number(amountMB),
            reason: reason ? reason.trim() : ''
        });

        await logAction(user, 'STORAGE_REQUESTED', `Requested ${amountMB} MB. Reason: ${reason ? reason.trim() : 'None'}`, req);

        const requestedAtLabel = storageReq.createdAt.toLocaleString();

        const userNotif = await Notification.create({
            userId: user.userId,
            title: 'Storage Request Submitted',
            message: `Your storage request has been submitted successfully.\n\nRequested Quota: ${storageReq.requestedQuotaMB} MB\nCurrent Quota: ${storageReq.currentQuotaMB} MB\nRequested On: ${requestedAtLabel}\nStatus: Pending`,
            type: 'STORAGE_REQUEST_SUBMITTED',
            metadata: {
                storageRequestId: storageReq._id,
                requestedMB: storageReq.requestedQuotaMB,
                currentQuotaMB: storageReq.currentQuotaMB,
                requestedAt: storageReq.createdAt,
                status: storageReq.status
            }
        });

        // Find all admins
        const admins = await User.find({ role: 'admin' });
        const io = req.app.get('io');
        
        // Notify each admin
        for (const admin of admins) {
            const adminNotif = await Notification.create({
                userId: admin.userId,
                title: 'Storage Increase Request',
                message: `${user.username} has requested an additional ${storageReq.requestedQuotaMB} MB of storage. You can manage this from the Storage Requests tab.${reason && reason.trim() ? `\n\nReason: ${reason.trim()}` : ''}`,
                type: 'STORAGE_REQUEST_RECEIVED',
                metadata: {
                    storageRequestId: storageReq._id,
                    requestedBy: user.username,
                    requestedMB: storageReq.requestedQuotaMB,
                    currentQuotaMB: storageReq.currentQuotaMB,
                    requestedAt: storageReq.createdAt,
                    status: storageReq.status,
                    reason: storageReq.reason
                }
            });

            if (io) {
                io.to(admin.userId).emit('NOTIFICATION_ADDED', adminNotif);
                io.to(admin.userId).emit('STORAGE_REQUEST_UPDATED', storageReq);
            }
        }

        if (io) {
            io.to(user.userId).emit('NOTIFICATION_ADDED', userNotif);
            io.to(user.userId).emit('STORAGE_REQUEST_UPDATED', storageReq);
        }

        res.json({ message: 'Storage request sent successfully.', request: storageReq });
    } catch (err) {
        console.error('Request storage error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── GET /api/auth/storage-requests ───────────────────────────────────────────
router.get('/storage-requests', authMiddleware, async (req, res) => {
    try {
        const requests = await StorageRequest.find({ userId: req.user.userId }).sort({ createdAt: -1 });
        res.json(requests);
    } catch (err) {
        console.error('Get storage requests error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// ─── DELETE /api/auth/storage-requests/:id ────────────────────────────────────
router.delete('/storage-requests/:id', authMiddleware, async (req, res) => {
    try {
        const reqId = req.params.id;
        const storageReq = await StorageRequest.findOne({ _id: reqId, userId: req.user.userId });
        if (!storageReq) {
            return res.status(404).json({ message: 'Storage request not found.' });
        }
        if (storageReq.status === 'Pending') {
            return res.status(400).json({ message: 'Cannot delete pending requests.' });
        }

        await StorageRequest.deleteOne({ _id: reqId });
        res.json({ message: 'Storage request deleted.' });
    } catch (err) {
        console.error('Delete storage request error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
