require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const AdmZip = require('adm-zip');
const libre = require('libreoffice-convert');
const { promisify } = require('util');
const libreConvert = promisify(libre.convert);

const authRoutes = require('./routes/auth');
const imageRoutes = require('./routes/images');
const folderRoutes = require('./routes/folders');
const adminRoutes = require('./routes/admin');
const trashRoutes = require('./routes/trash');
const workspaceRoutes = require('./routes/workspaces');
const convertRoutes = require('./routes/convert');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'https://cdn.tarcin.com'],
    credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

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
// Forces Content-Disposition: inline so browser SHOWS the file instead of downloading it.
app.use('/cdn', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        // Force text/plain for CSV so browsers show it instead of auto-downloading
        if (ext === '.csv') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        }
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
    },
}));

// ── Forced Download Endpoint ──────────────────────────────────────────────────
// Forces Content-Disposition: attachment so the browser DOWNLOADS the file.
app.get('/api/download/:userId/:filename', async (req, res) => {
    const Asset = require('./models/Asset');
    const { userId, filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', userId, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: 'File not found' });
    }

    try {
        // Find the record to get the original filename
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

// ── Universal Public Previewer ───────────────────────────────────────────────
// Serves specialized previews for all formats with a "Download Original" button.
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

    // ── Look up real original name for the toolbar ─────────────────────────
    let originalName = filename;
    try {
        const asset = await Asset.findOne({ userId, filename });
        if (asset?.originalName) originalName = asset.originalName;
    } catch (_) {}

    const rawUrl     = `${process.env.CDN_BASE_URL}/${userId}/${filename}`;
    const previewUrl = `${process.env.CDN_BASE_URL.replace('/cdn', '')}/cdn-preview/${userId}/${filename}`;

    // ── Generate Content Viewer ─────────────────────────────────────────────
    let richContent = '';
    let themeColor = '#1a73e8'; // Default Tarcin Blue
    let typeLabel = 'File Preview';

    // A. Images -> Custom "Cover" Viewer
    if (imageExts.includes(extLower)) {
        themeColor = '#4285f4'; // Photo Blue
        richContent = `<div class="media-container"><img src="${rawUrl}" class="media-content img-content" alt="${originalName}"></div>`;
        typeLabel = 'Image Preview';
    }
    // B. Videos -> Custom "Cover" Viewer
    else if (videoExts.includes(extLower)) {
        themeColor = '#ea4335'; // Video Red
        richContent = `<div class="media-container"><video src="${rawUrl}" class="media-content" controls autoplay></video></div>`;
        typeLabel = 'Video Preview';
    }
    // C. PDFs -> High-Fidelity Embed
    else if (pdfExts.includes(extLower)) {
        themeColor = '#ff5722'; // PDF Orange
        richContent = `<iframe src="${rawUrl}" class="full-frame" frameborder="0"></iframe>`;
        typeLabel = 'PDF Viewer';
    }
    // D. Office Documents -> Embed PDF Conversion
    else if (officeExts.includes(extLower)) {
        richContent = `<iframe src="${previewUrl}" class="full-frame" frameborder="0"></iframe>`;
        typeLabel = 'Document Preview';
    }
    // E. CSV -> Custom Visual Table
    else if (extLower === 'csv') {
        themeColor = '#217346'; // Excel Green
        typeLabel = 'Spreadsheet View';
        try {
            const workbook = XLSX.readFile(filePath);
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const htmlTable = XLSX.utils.sheet_to_html(sheet);
            richContent = `<div class="csv-viewer">${htmlTable}</div>`;
        } catch (e) {
            richContent = `<div class="error-msg">Problem parsing spreadsheet data.</div>`;
        }
    } 
    // D. ZIP -> Custom Visual Explorer (Table View)
    else if (extLower === 'zip') {
        themeColor = '#f3a131'; // Archive Orange
        typeLabel = 'Archive Explorer';
        try {
            const zip = new AdmZip(filePath);
            const rows = zip.getEntries().map(e => {
                const ext = path.extname(e.entryName).toLowerCase().replace('.', '') || (e.isDirectory ? 'Folder' : 'File');
                return `
                <tr>
                    <td class="z-name-td"><span class="z-icon">${e.isDirectory ? '📁' : '📄'}</span> ${e.entryName}</td>
                    <td>${e.isDirectory ? '--' : (e.header.size / 1024).toFixed(1) + ' KB'}</td>
                    <td class="z-type-td">${ext.toUpperCase()}</td>
                </tr>`;
            }).join('');
            
            richContent = `
                <div class="zip-viewer">
                    <div class="z-title">Contents of ${originalName}</div>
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
    // E. TXT / Code Files -> Professional Full-Screen Text Viewer
    else if (extLower === 'txt' || extLower === 'js' || extLower === 'md' || extLower === 'css') {
        themeColor = '#000000'; // Pure Black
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
    // F. Everything else -> Try to embed or fallback
    else {
        richContent = `<iframe src="${rawUrl}" class="full-frame" frameborder="0"></iframe>`;
    }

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
            padding-bottom: 0; background: #000;
        }
        .full-frame { width: 100%; height: 100%; border: none; display: block; background: #333; }
        
        /* Media "Cover" Viewer Styling */
        .media-container { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #0a0a0a; perspective: 1000px; }
        .media-content { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 20px 80px rgba(0,0,0,0.8); transition: transform 0.3s ease; }
        .img-content:hover { transform: scale(1.02); }

        /* Scoped Views */
        .csv-viewer { background: #fff; width: 100%; height: 100%; }
        .csv-viewer table { border-collapse: collapse; width: 100%; font-size: 13px; }
        .csv-viewer th { background: #f8f9fa; position: sticky; top: 0; z-index: 10; border: 1px solid #e0e0e0; padding: 12px 24px; text-align: left; }
        .csv-viewer td { border: 1px solid #e0e0e0; padding: 12px 24px; white-space: nowrap; background: #fff; }
        
        .zip-viewer { width: 100%; min-height: 100%; background: #fff; }
        .z-title { background: #f8f9fa; padding: 25px 30px; font-weight: 700; border-bottom: 2px solid ${themeColor}; color: #3c4043; font-size: 16px; }
        .z-table-wrap { overflow-x: auto; }
        .z-table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
        .z-table th { background: #fdfdfd; padding: 15px 30px; color: #5f6368; font-weight: 600; border-bottom: 1px solid #eee; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; }
        .z-table td { padding: 15px 30px; border-bottom: 1px solid #f8f8f8; color: #202124; }
        .z-table tr:hover { background: #fffcf5; }
        .z-name-td { font-family: 'Consolas', monospace; color: #1a73e8 !important; display: flex; align-items: center; }
        .z-icon { margin-right: 15px; font-size: 18px; opacity: 0.8; }
        .z-type-td { color: #70757a; font-weight: 500; }

        /* Full-Screen Text Viewer Styling */
        .text-viewer-fs { 
            width: 100%; height: 100%; 
            background: #000; color: #fff;
            overflow-y: auto;
        }
        .t-content-fs { 
            padding: 60px; margin: 0; 
            color: #efefef;
            font-family: 'Cascadia Code', 'Consolas', monospace; 
            font-size: 16px; line-height: 1.8; 
            white-space: pre-wrap;
        }

        .error-msg { padding: 40px; text-align: center; color: #d93025; font-weight: 500; }

        /* Universal Floating Toolbar */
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
            <span class="tb-filename">${originalName}</span>
            <a href="/api/download/${userId}/${filename}" class="tb-btn tb-dl-btn">⬇️ Download Original</a>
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
