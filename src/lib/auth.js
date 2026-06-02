import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '@/models/User';
import connectDB from '@/lib/db';

function hashApiToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

export async function verifyAuth(request) {
    await connectDB();
    
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return { error: 'No token provided', status: 401 };
    }

    const token = authHeader.split(' ')[1];

    try {
        if (token.startsWith('tcdn_')) {
            const tokenHash = hashApiToken(token);
            const user = await User.findOne({
                apiTokens: {
                    $elemMatch: {
                        tokenHash,
                        revokedAt: null,
                    },
                },
            });

            if (!user) {
                return { error: 'Invalid or expired token', status: 401 };
            }

            const apiToken = user.apiTokens.find(item => item.tokenHash === tokenHash && !item.revokedAt);
            if (apiToken) {
                apiToken.lastUsedAt = new Date();
                await user.save();
            }

            return {
                user: {
                    userId: user.userId,
                    _id: user._id.toString(),
                    username: user.username,
                    role: user.role || 'user',
                    authType: 'api-token',
                }
            };
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        return {
            user: {
                userId: decoded.userId,
                _id: decoded._id,
                username: decoded.username,
                role: decoded.role || 'user',
                authType: 'jwt',
            }
        };

    } catch (err) {
        return { error: 'Invalid or expired token', status: 401 };
    }
}