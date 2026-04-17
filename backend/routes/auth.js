const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { encrypt, decrypt } = require('../utils/cryptoUtils');

const router = express.Router();

// POST /api/auth/register — DISABLED (admin-only user creation)
router.post('/register', (req, res) => {
    return res.status(403).json({
        message: 'Public registration is disabled. Contact your administrator.',
    });
});

// GET /api/auth/me - Sync current user profile
router.get('/me', authMiddleware, async (req, res) => {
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

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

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
router.post('/2fa/verify-setup', async (req, res) => {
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
router.post('/2fa/login', async (req, res) => {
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

module.exports = router;
