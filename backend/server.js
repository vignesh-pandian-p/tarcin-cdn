require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const { securityHeaders, createRateLimiter } = require('./middleware/security');
const authRoutes = require('./routes/auth');
const imageRoutes = require('./routes/images');
const folderRoutes = require('./routes/folders');
const adminRoutes = require('./routes/admin');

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
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Public CDN serving — /cdn/:userId/:filename
app.use('/cdn', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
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
        const server = app.listen(PORT, () => {
            console.log(`INFO: ImageCDN API running on http://localhost:${PORT}`);
            console.log(`INFO: CDN serving at http://localhost:${PORT}/cdn/:userId/:filename`);
        });

        const shutdown = (signal) => {
            console.log(`INFO: ${signal} received, shutting down gracefully...`);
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
