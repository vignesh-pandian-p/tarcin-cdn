const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'No token provided' });
        }

        const token = authHeader.split(' ')[1];

        // Personal API token authentication (tcdn_...)
        if (token.startsWith('tcdn_')) {
            const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
            const user = await User.findOne({
                apiTokens: { $elemMatch: { tokenHash, revokedAt: null } },
            }).select('userId username role');

            if (!user) {
                return res.status(401).json({ message: 'Invalid or revoked API token' });
            }

            User.updateOne(
                { _id: user._id, 'apiTokens.tokenHash': tokenHash },
                { $set: { 'apiTokens.$.lastUsedAt': new Date() } }
            ).catch(() => {});

            req.user = {
                userId: user.userId,
                _id: user._id,
                username: user.username,
                role: user.role || 'user',
                authType: 'apiToken',
            };
            return next();
        }

        // Interactive JWT authentication
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded._id).select('userId username role');
        if (!user) {
            return res.status(401).json({ message: 'Account no longer exists' });
        }

        // Expose live userId, _id, username, and role on req.user
        req.user = {
            userId: user.userId,
            _id: user._id,
            username: user.username,
            role: user.role || 'user',
            authType: 'jwt',
        };

        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

module.exports = authMiddleware;
