require('./config/env').loadEnv();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const libre = require('libreoffice-convert');
const { promisify } = require('util');
const libreConvert = promisify(libre.convert);
const http = require('http');
const { Server } = require('socket.io');
const { escapeHtml, spreadsheetFileToHtmlSections } = require('./utils/spreadsheetHtml');

const authRoutes = require('./routes/auth');
const imageRoutes = require('./routes/images');
const folderRoutes = require('./routes/folders');
const adminRoutes = require('./routes/admin');
const trashRoutes = require('./routes/trash');
const workspaceRoutes = require('./routes/workspaces');
const convertRoutes = require('./routes/convert');
const pathUploadRoutes = require('./routes/pathUpload');
const pathOperationRoutes = require('./routes/pathOperations');

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,https://cdn2.tarcin.in')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

// Trust the single Nginx reverse proxy in front of Express so req.ip and
// express-rate-limit use the real client IP from X-Forwarded-For.
app.set('trust proxy', 1);

// Middleware
app.use(cors({
    origin: CLIENT_ORIGINS,
    credentials: true,
}));
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const server = http.createServer(app);

// Socket.io initialization with Authentication
const io = new Server(server, {
    cors: {
        origin: CLIENT_ORIGINS,
        credentials: true
    }
});

// Socket.io Middleware for Authentication
const jwt = require('jsonwebtoken');
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;
        if (!token) return next(new Error('Authentication error'));
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = decoded;
        next();
    } catch (err) {
        next(new Error('Authentication error'));
    }
});

io.on('connection', (socket) => {
    // Automatically join the user to their own personal room (for invites, storage sync, etc.)
    if (socket.user && socket.user.userId) {
        socket.join(socket.user.userId);
        console.log(`Socket [${socket.id}] joined personal room: ${socket.user.userId}`);
    }

    socket.on('join_workspace', (workspaceId) => {
        if (workspaceId) {
            socket.join(workspaceId);
        }
    });

    socket.on('leave_workspace', (workspaceId) => {
        if (workspaceId) {
            socket.leave(workspaceId);
        }
    });

    socket.on('disconnect', () => {
        console.log(`Socket disconnected: ${socket.id}`);
    });
});

// Attach io to app so routes can access it via req.app.get('io')
app.set('io', io);

// ── MIME types that browsers can render inline natively ──────────────────────
const INLINE_MIME_TYPES = new Set([
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'image/svg+xml', 'image/bmp', 'image/tiff', 'image/x-icon',
    // Videos
    'video/mp4', 'video/webm', 'video/ogg',
    // Audio
    'audio/mpeg', 'audio/ogg', 'audio/wav',
    // Documents browser can render
    'application/pdf',
    'text/plain', 'text/csv', 'text/html', 'text/xml',
    'application/json', 'application/xml',
]);

// ── Public CDN serving — /cdn/:userId/:filename ──────────────────────────────
app.use('/cdn', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.csv') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        }
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
    },
}));

// ── Forced Download Endpoint ──────────────────────────────────────────────────
app.get('/api/download/:userId/:filename', async (req, res) => {
    const Asset = require('./models/Asset');
    const { userId, filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', userId, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: 'File not found' });
    }

    try {
        const asset = await Asset.findOne({ userId, filename });
        const downloadName = asset?.originalName || filename;

        res.download(filePath, downloadName, (err) => {
            if (err) {
                console.error("Download Error:", err);
                if (!res.headersSent) {
                    res.status(500).send("Error during download.");
                }
            }
        });
    } catch (err) {
        console.error("Download Error:", err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// ── Public Preview PDF serving (on-the-fly conversion) ──────────────────────
app.get('/cdn-preview/:userId/:filename', async (req, res) => {
    const { userId, filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', userId, filename);
    if (!fs.existsSync(filePath)) return res.status(404).send('File not found.');

    const ext = path.extname(filename).toLowerCase();
    const officeExts = ['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
    
    if (!officeExts.includes(ext)) {
        return res.redirect(`/cdn/${userId}/${filename}`);
    }

    try {
        const inputBuf = fs.readFileSync(filePath);
        const pdfBuf = await libreConvert(inputBuf, '.pdf', undefined);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline');
        res.send(pdfBuf);
    } catch (err) {
        console.error('PDF Conversion Error:', err);
        res.status(500).send('Error generating preview.');
    }
});

// ── SVG Icon Helpers ─────────────────────────────────────────────────────────
const ICONS = {
    folder: `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
    file:   `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    zip:    `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><circle cx="16" cy="16" r="2"/><path d="M16 8v6"/><path d="M15 10h2"/><path d="M15 12h2"/></svg>`,
    word:   `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#2b579a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#2b579a" stroke="none"/><text x="11" y="20" fill="#fff" font-size="7" font-weight="900" font-family="Arial">DOC</text></svg>`,
    excel:  `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#107c10" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#107c10" stroke="none"/><text x="11" y="20" fill="#fff" font-size="7" font-weight="900" font-family="Arial">XLS</text></svg>`,
    csv:    `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#107c10" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#107c10" stroke="none"/><text x="11" y="20" fill="#fff" font-size="7" font-weight="900" font-family="Arial">CSV</text></svg>`,
    pdf:    `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#e11d48" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#e11d48" stroke="none"/><text x="11.2" y="20" fill="#fff" font-size="7" font-weight="900" font-family="Arial">PDF</text></svg>`,
    image:  `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
    video:  `<svg class="z-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="15" x="2" y="4.5" rx="2" ry="2"/><path d="m22 8-6 4 6 4V8z"/></svg>`,
    download: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px;vertical-align:middle;margin-right:6px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
};

// ── Universal Public Previewer ───────────────────────────────────────────────
app.get('/cdn-info/:userId/:filename', async (req, res) => {
    const Asset = require('./models/Asset');
    const { userId, filename } = req.params;
    const hideToolbar = req.query.embed === '1';
    const filePath = path.join(__dirname, 'uploads', userId, filename);
    if (!fs.existsSync(filePath)) return res.status(404).send('File not found.');

    const extLower   = path.extname(filename).toLowerCase().replace('.', '');
    const officeExts = ['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt'];
    const imageExts  = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'];
    const videoExts  = ['mp4', 'webm', 'ogg'];
    const pdfExts    = ['pdf'];

    let originalName = filename;
    try {
        const asset = await Asset.findOne({ userId, filename });
        if (asset?.originalName) originalName = asset.originalName;
    } catch (_) {}

    const rawUrl     = `${process.env.CDN_BASE_URL}/${userId}/${filename}`;
    const previewUrl = `${process.env.CDN_BASE_URL.replace('/cdn', '')}/cdn-preview/${userId}/${filename}`;

    let richContent = '';
    let themeColor = '#1a73e8';
    let typeLabel = 'File Preview';

    // A. Images
    if (imageExts.includes(extLower)) {
        themeColor = '#1a73e8';
        richContent = `<div class="media-container"><img src="${rawUrl}" class="media-content img-content" alt="${originalName}"></div>`;
        typeLabel = 'Image Preview';
    }
    // B. Videos
    else if (videoExts.includes(extLower)) {
        themeColor = '#1a73e8';
        richContent = `<div class="media-container"><video src="${rawUrl}" class="media-content" controls autoplay></video></div>`;
        typeLabel = 'Video Preview';
    }
    // C. PDFs
    else if (pdfExts.includes(extLower)) {
        themeColor = '#1a73e8';
        richContent = `<iframe src="${rawUrl}" class="full-frame" frameborder="0"></iframe>`;
        typeLabel = 'PDF Viewer';
    }
    // D. Office Documents
    else if (officeExts.includes(extLower)) {
        richContent = `<iframe src="${previewUrl}" class="full-frame" frameborder="0"></iframe>`;
        typeLabel = 'Document Preview';
    }
    // E. CSV -> Custom Visual Table
    else if (extLower === 'csv') {
        themeColor = '#1a73e8';
        typeLabel = 'Spreadsheet View';
        try {
            const [sheet] = await spreadsheetFileToHtmlSections(filePath);
            richContent = `
                <div class="csv-viewer">
                    <div class="z-title">
                        ${ICONS.excel} Spreadsheet: ${escapeHtml(originalName)}
                    </div>
                    <div class="z-table-wrap">${sheet?.tableHtml || '<table><tbody></tbody></table>'}</div>
                </div>`;
        } catch (e) {
            richContent = `<div class="error-msg">Problem parsing spreadsheet data.</div>`;
        }
    }
    // F. ZIP -> Archive Explorer
    else if (extLower === 'zip') {
        themeColor = '#1a73e8';
        typeLabel = 'Archive Explorer';
        try {
            const zip = new AdmZip(filePath);
            const rows = zip.getEntries().map(e => {
                const ext = path.extname(e.entryName).toLowerCase().replace('.', '') || (e.isDirectory ? 'Folder' : 'File');
                const icon = e.isDirectory ? ICONS.folder : ICONS.file;
                return `
                <tr>
                    <td class="z-name-td">${icon} ${e.entryName}</td>
                    <td>${e.isDirectory ? '--' : (e.header.size / 1024).toFixed(1) + ' KB'}</td>
                    <td class="z-type-td">${ext.toUpperCase()}</td>
                </tr>`;
            }).join('');

            richContent = `
                <div class="zip-viewer">
                    <div class="z-title">
                        ${ICONS.zip} Contents of ${originalName}
                    </div>
                    <div class="z-table-wrap">
                        <table class="z-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Size</th>
                                    <th>Type</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                    </div>
                </div>`;
        } catch (e) {
            richContent = `<div class="error-msg">Problem reading archive contents.</div>`;
        }
    }
    // G. TXT / Code Files
    else if (extLower === 'txt' || extLower === 'js' || extLower === 'md' || extLower === 'css') {
        themeColor = '#000000';
        typeLabel = 'Full-Screen View';
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            richContent = `
                <div class="text-viewer-fs">
                    <pre class="t-content-fs"><code>${content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>
                </div>`;
        } catch (e) {
            richContent = `<div class="error-msg">Problem reading document content.</div>`;
        }
    }
    // H. Everything else
    else {
        richContent = `<iframe src="${rawUrl}" class="full-frame" frameborder="0"></iframe>`;
    }

    let barIcon = ICONS.file;
    if (extLower === 'zip' || extLower === 'rar' || extLower === '7z') barIcon = ICONS.zip;
    else if (['doc', 'docx'].includes(extLower)) barIcon = ICONS.word;
    else if (extLower === 'csv') barIcon = ICONS.csv;
    else if (['xls', 'xlsx'].includes(extLower)) barIcon = ICONS.excel;
    else if (['pdf'].includes(extLower)) barIcon = ICONS.pdf;
    else if (imageExts.includes(extLower)) barIcon = ICONS.image;
    else if (videoExts.includes(extLower)) barIcon = ICONS.video;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${originalName} — Preview</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f1f3f4; color: #202124; height: 100vh; overflow: hidden;
            display: flex; flex-direction: column;
        }
        .top-stripe { height: 4px; background: ${themeColor}; width: 100%; position: absolute; top: 0; z-index: 1000; }
        .viewport {
            position: absolute; top: 0; left: 0; right: 0; bottom: 0;
            overflow-y: auto; overflow-x: hidden;
            padding: 20px 20px; background: #000;
        }
        .full-frame { width: 100%; height: 100%; border: none; display: block; background: #333; }

        /* Media Viewer */
        .media-container { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #0a0a0a; perspective: 1000px; }
        .media-content { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 20px 80px rgba(0,0,0,0.8); transition: transform 0.3s ease; }
        .img-content:hover { transform: scale(1.02); }

        /* CSV Viewer */
        .csv-viewer { 
            background: #fff; max-width: 1100px; margin: 0 auto; 
            min-height: calc(100vh - 40px);
            border-radius: 8px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            overflow: hidden;
        }
        .csv-viewer table { border-collapse: collapse; width: 100%; font-size: 13px; }
        .csv-viewer th { background: #f8f9fa; position: sticky; top: 0; z-index: 10; border: 1px solid #e0e0e0; padding: 12px 24px; text-align: left; }
        .csv-viewer td { border: 1px solid #e0e0e0; padding: 12px 24px; white-space: nowrap; background: #fff; }

        /* ZIP Viewer */
        .zip-viewer { 
            max-width: 1000px; margin: 0 auto; 
            min-height: calc(100vh - 40px);
            background: #fff; border-radius: 8px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            overflow: hidden;
        }
        .z-title { background: #f8f9fa; padding: 25px 30px; font-weight: 700; border-bottom: 2px solid ${themeColor}; color: #3c4043; font-size: 16px; }
        .z-table-wrap { overflow-x: auto; }
        .z-table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
        .z-table th { background: #fdfdfd; padding: 15px 30px; color: #5f6368; font-weight: 600; border-bottom: 1px solid #eee; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; }
        .z-table td { padding: 15px 30px; border-bottom: 1px solid #f8f8f8; color: #202124; }
        .z-table tr:hover { background: #fffcf5; }
        .z-name-td { font-family: 'Consolas', monospace; color: #1a73e8 !important; display: flex; align-items: center; gap: 10px; }
        .z-icon { width: 18px; height: 18px; flex-shrink: 0; }
        .z-type-td { color: #70757a; font-weight: 500; }

        /* Text Viewer */
        .text-viewer-fs { 
            max-width: 1000px; margin: 0 auto;
            min-height: calc(100vh - 40px);
            background: #1e1e1e; color: #fff; border-radius: 8px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            overflow: hidden;
        }
        .t-content-fs { padding: 40px; margin: 0; color: #efefef; font-family: 'Cascadia Code', 'Consolas', monospace; font-size: 14px; line-height: 1.8; white-space: pre-wrap; }

        .error-msg { padding: 40px; text-align: center; color: #d93025; font-weight: 500; }

        /* Floating Toolbar */
        .toolbar-wrap {
            position: fixed; bottom: 30px; left: 50%; transform: translateX(-50%);
            z-index: 9999;
            ${hideToolbar ? 'display: none !important;' : ''}
        }
        .toolbar {
            background: rgba(32, 33, 36, 0.9); backdrop-filter: blur(12px);
            padding: 10px 16px; border-radius: 50px; border: 1px solid rgba(255,255,255,0.15);
            display: flex; align-items: center; gap: 20px; color: #fff;
            box-shadow: 0 10px 40px rgba(0,0,0,0.4);
        }
        .tb-filename { font-size: 14px; font-weight: 500; border-right: 1px solid rgba(255,255,255,0.2); padding-right: 20px; max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .tb-dl-btn {
            background: ${themeColor}; color: #fff; text-decoration: none;
            padding: 10px 24px; border-radius: 50px; font-size: 13px; font-weight: 700;
            transition: all 0.2s; border: none; cursor: pointer;
            display: inline-flex; align-items: center;
        }
        .tb-dl-btn:hover { filter: brightness(1.2); transform: scale(1.05); }
    </style>
</head>
<body>
    <div class="top-stripe"></div>
    <div class="viewport">
        ${richContent}
    </div>

    <div class="toolbar-wrap">
        <div class="toolbar">
            <span class="tb-filename">${barIcon} ${originalName}</span>
            <a href="/api/download/${userId}/${filename}" class="tb-btn tb-dl-btn">
                ${ICONS.download} Download Original
            </a>
        </div>
    </div>
</body>
</html>`);
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/trash', trashRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/convert', convertRoutes);
app.use('/api/upload-by-path', pathUploadRoutes);
app.use('/api/by-path', pathOperationRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'ImageCDN API is running' });
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('INFO: Connected to MongoDB');
        server.listen(PORT, () => {
            console.log(`INFO: ImageCDN API running on http://localhost:${PORT}`);
            console.log(`INFO: CDN serving at http://localhost:${PORT}/cdn/:userId/:filename`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    });
