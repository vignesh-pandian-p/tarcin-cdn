require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const { securityHeaders, createRateLimiter } = require('./middleware/security');
const { resolveSafePath } = require('./utils/fileSecurity');
const { mimeFromExt, parseImageTransform, getOrCreateCachedTransform } = require('./utils/imageTransform');
const authRoutes = require('./routes/auth');
const imageRoutes = require('./routes/images');
const folderRoutes = require('./routes/folders');
const trashRoutes = require('./routes/trash');
const tokenRoutes = require('./routes/tokens');
const adminRoutes = require('./routes/admin');
const { startTrashPurgeScheduler } = require('./jobs/trashPurgeJob');

const REQUIRED_ENV = ['MONGO_URI', 'JWT_SECRET', 'CDN_BASE_URL'];
const missingEnv = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
    console.error(`FATAL: Missing required environment variable(s): ${missingEnv.join(', ')}`);
    process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

const defaultOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://cdn.tarcin.com',
    'https://cdn.tarcin.in',
];
const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : defaultOrigins;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Middleware
app.use(securityHeaders);
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Public CDN serving — /cdn/:userId/:filename (supports ?thumb=1 and ?w=&h=&q=&format= via sharp)
const UPLOADS_ROOT = path.resolve(__dirname, 'uploads');
const MAX_TRANSFORM_SOURCE_BYTES = 25 * 1024 * 1024;

function applyCdnSecurityHeaders(res, filePath = '') {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    const ext = path.extname(filePath || '').toLowerCase();
    if (ext === '.svg') {
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    } else {
        res.setHeader('Content-Security-Policy', "default-src 'none'; media-src 'self'; style-src 'unsafe-inline'");
    }
}

app.get('/cdn/:userId/:filename', async (req, res, next) => {
    try {
        const { userId, filename } = req.params;
        if (!userId || !filename || String(userId).startsWith('.') || String(filename).startsWith('.')) {
            return res.status(404).end();
        }

        const sourceMime = mimeFromExt(path.extname(filename));
        const transformOpts = parseImageTransform(req, sourceMime);
        if (!transformOpts) return next();

        const filePath = resolveSafePath(UPLOADS_ROOT, String(userId), String(filename));
        const stat = await fs.promises.stat(filePath).catch(() => null);
        if (!stat || !stat.isFile() || stat.size > MAX_TRANSFORM_SOURCE_BYTES) {
            return next();
        }

        const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}-${transformOpts.variant}"`;
        if (req.headers['if-none-match'] === etag) {
            applyCdnSecurityHeaders(res, filename);
            res.setHeader('ETag', etag);
            return res.status(304).end();
        }

        const { buffer, contentType, cacheHit } = await getOrCreateCachedTransform({
            uploadsRoot: UPLOADS_ROOT,
            userId,
            filename,
            sourcePath: filePath,
            stat,
            opts: transformOpts,
        });

        applyCdnSecurityHeaders(res, filename);
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('ETag', etag);
        res.setHeader('X-Transform-Cache', cacheHit ? 'HIT' : 'MISS');
        if (transformOpts.varyAccept) {
            res.setHeader('Vary', 'Accept');
        }
        return res.send(buffer);
    } catch (err) {
        console.warn('Image transform skipped:', err.message);
        return next();
    }
});

app.use('/cdn', (req, res, next) => {
    const segments = String(req.path || '').split('/').filter(Boolean);
    if (segments.some((seg) => seg.startsWith('.') || seg.includes('..'))) {
        return res.status(404).end();
    }
    return next();
}, express.static(UPLOADS_ROOT, {
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
        applyCdnSecurityHeaders(res, filePath);
    },
}));

// Rate limiters
const apiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: 'Too many API requests. Please try again shortly.',
});
const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', loginLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/trash', trashRoutes);
app.use('/api/tokens', tokenRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
        status: dbReady ? 'ok' : 'degraded',
        db: dbReady ? 'connected' : 'disconnected',
        message: 'ImageCDN API is running',
    });
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('INFO: Connected to MongoDB');
        const stopTrashPurge = startTrashPurgeScheduler();
        const server = app.listen(PORT, () => {
            console.log(`INFO: ImageCDN API running on http://localhost:${PORT}`);
            console.log(`INFO: CDN serving at http://localhost:${PORT}/cdn/:userId/:filename`);
        });

        const shutdown = (signal) => {
            console.log(`INFO: ${signal} received, shutting down gracefully...`);
            stopTrashPurge();
            server.close(async () => {
                await mongoose.disconnect().catch(() => {});
                process.exit(0);
            });
        };
        process.on('SIGINT', () => shutdown('SIGINT'));
        process.on('SIGTERM', () => shutdown('SIGTERM'));
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });
