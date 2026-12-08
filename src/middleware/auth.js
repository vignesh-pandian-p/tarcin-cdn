const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');

function hashApiToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'No token provided' });
        }

        const token = authHeader.split(' ')[1];

        if (token.startsWith('tcdn_')) {
            const tokenHash = hashApiToken(token);
            const user = await User.findOne(
                {
                    apiTokens: {
                        $elemMatch: {
                            tokenHash,
                            revokedAt: null,
                        },
                    },
                },
                { userId: 1, _id: 1, username: 1, role: 1, apiTokens: 1 }
            ).lean();

            if (!user) {
                return res.status(401).json({ message: 'Invalid or expired token' });
            }

            const apiToken = (user.apiTokens || []).find(item => item.tokenHash === tokenHash && !item.revokedAt);
            const lastUsedMs = apiToken?.lastUsedAt ? new Date(apiToken.lastUsedAt).getTime() : 0;
            if (apiToken && Date.now() - lastUsedMs > 60_000) {
                User.updateOne(
                    { _id: user._id, 'apiTokens._id': apiToken._id },
                    { $set: { 'apiTokens.$.lastUsedAt': new Date() } }
                ).catch(() => {});
            }

            req.user = {
                userId: user.userId,
                _id: user._id,
                username: user.username,
                role: user.role || 'user',
                authType: 'api-token',
            };

            return next();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Expose userId, _id, username, and role on req.user
        req.user = {
            userId: decoded.userId,
            _id: decoded._id,
            username: decoded.username,
            role: decoded.role || 'user',
            authType: 'jwt',
        };

        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

module.exports = authMiddleware;
