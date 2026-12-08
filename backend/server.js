require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const imageRoutes = require('./routes/images');
const folderRoutes = require('./routes/folders');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://cdn.tarcin.com'],
    credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Public CDN serving — /cdn/:userId/:filename
app.use('/cdn', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    },
}));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'ImageCDN API is running' });
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('INFO: Connected to MongoDB');
        app.listen(PORT, () => {
            console.log(`INFO: ImageCDN API running on http://localhost:${PORT}`);
            console.log(`INFO: CDN serving at http://localhost:${PORT}/cdn/:userId/:filename`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });
