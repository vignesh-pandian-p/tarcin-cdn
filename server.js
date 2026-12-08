// 1. Load environment variables with explicit production/local precedence
require('./src/scripts/loadEnv').loadEnv();
const dev = process.env.NODE_ENV !== 'production';

// 2. Standard Imports
const express = require('express');
const next = require('next');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const sharp = require('sharp');

const MAX_REDIS_BINARY_BYTES = 5 * 1024 * 1024;
const MAX_THUMBNAIL_SOURCE_BYTES = 25 * 1024 * 1024;
const path = require('path');
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');
const { escapeHtml } = require('./src/utils/spreadsheetHtml');
const { getCachedBinary, setCachedBinary, getCached, setCached, pingRedis } = require('./src/utils/redisCache');
const { buildScopedEtag, applyNoStoreHeaders, applyCdnHeaders } = require('./src/utils/cdnHeaders');
const { resolveAssetProvider } = require('./src/storage');
const { parseImageTransform, transformImageBuffer } = require('./src/utils/imageTransform');
const { extractVideoPosterWebp } = require('./src/utils/videoThumbnail');
const { trackAssetViewAfterSuccessfulResponse } = require('./src/utils/analyticsTracker');

// 3. Import your existing route handlers
const authRoutes = require('./src/routes/auth');
const imageRoutes = require('./src/routes/images');
const folderRoutes = require('./src/routes/folders');
const adminRoutes = require('./src/routes/admin');
const { gdriveOAuthCallback } = require('./src/routes/adminStorage');
const trashRoutes = require('./src/routes/trash');
const workspaceRoutes = require('./src/routes/workspaces');
const notificationRoutes = require('./src/routes/notifications');
const convertRoutes = require('./src/routes/convert');
const pathUploadRoutes = require('./src/routes/pathUpload');
const pathOperationRoutes = require('./src/routes/pathOperations');
const chunkUploadRoutes = require('./src/routes/chunkUploads');
const webhookRoutes = require('./src/routes/webhooks');
const { startTrashPurgeScheduler } = require('./src/jobs/trashPurgeJob');
const auth = require('./src/middleware/auth');
const PORT = process.env.PORT || 3000;

// Initialize Next.js
const nextApp = next({ dev });
const handle = nextApp.getRequestHandler();

const CLIENT_ORIGINS = (process.env.CLIENT_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173,https://cdn2.tarcin.in')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

// Boot up Next.js, then start Express
nextApp.prepare().then(async () => {
    const app = express();
    const server = http.createServer(app);

    // 1. Establish Database Connection FIRST
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('INFO: Connected to MongoDB');
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        process.exit(1);
    }

    // 2. Middleware
    app.set('trust proxy', 1);
    app.use(compression({
        filter: (req, res) => {
            if (req.path.startsWith('/api/download/')) return false;
            if (req.path.startsWith('/cdn/') && !(req.headers.accept || '').includes('text/html')) return false;
            return compression.filter(req, res);
        }
    }));
    app.use(cors({
        origin: CLIENT_ORIGINS,
        credentials: true,
    }));
    // Required for DuckDB-WASM SharedArrayBuffer support
    app.use((req, res, next) => {
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
        res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        next();
    });
    app.use(express.json({ limit: '100mb' }));
    app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    // 3. Socket.io Initialization
    const io = new Server(server, {
        cors: {
            origin: CLIENT_ORIGINS,
            credentials: true
        }
    });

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
        if (socket.user && socket.user.userId) {
            socket.join(socket.user.userId);
            console.log(`Socket [${socket.id}] joined personal room: ${socket.user.userId}`);
        }
        socket.on('join_workspace', (workspaceId) => { if (workspaceId) socket.join(workspaceId); });
        socket.on('leave_workspace', (workspaceId) => { if (workspaceId) socket.leave(workspaceId); });
        socket.on('disconnect', () => console.log(`Socket disconnected: ${socket.id}`));
    });

    app.set('io', io);

    // ── File type maps ──────────────────────────────────────────────────────────
    const Asset = require('./src/models/Asset');

    const CODE_LANGS = { txt:'Plain Text',js:'JavaScript',ts:'TypeScript',jsx:'React JSX',tsx:'React TSX',py:'Python',java:'Java',c:'C',cpp:'C++',cs:'C#',go:'Go',rb:'Ruby',php:'PHP',swift:'Swift',kt:'Kotlin',rs:'Rust',r:'R',lua:'Lua',pl:'Perl',scala:'Scala',sql:'SQL',sh:'Shell',bash:'Bash',zsh:'Zsh',fish:'Fish',ps1:'PowerShell',bat:'Batch',cmd:'CMD',yml:'YAML',yaml:'YAML',toml:'TOML',ini:'INI',cfg:'Config',env:'Env',dockerfile:'Dockerfile',makefile:'Makefile',gradle:'Gradle',cmake:'CMake',tf:'Terraform',hcl:'HCL',dart:'Dart',vue:'Vue',svelte:'Svelte',html:'HTML',css:'CSS',scss:'SCSS',sass:'SASS',less:'LESS',xml:'XML',json:'JSON',md:'Markdown',mdx:'MDX',graphql:'GraphQL',proto:'Protobuf' };
    const BINARY_EXTS  = new Set(['exe','msi','dmg','apk','deb','rpm','bin','iso','dll','img','appimage','elf','so','dylib','pkg','cab','jar','war','ear','class']);
    const MODEL_3D_EXTS = new Set(['glb','gltf','obj','stl','blend','fbx','3ds','dae','ply']);
    const MODEL_VIEWABLE = new Set(['glb','gltf']); // model-viewer supports these natively

    function fmtSize(bytes) {
        if (!bytes) return '';
        if (bytes > 1073741824) return (bytes/1073741824).toFixed(2)+' GB';
        if (bytes > 1048576) return (bytes/1048576).toFixed(2)+' MB';
        return (bytes/1024).toFixed(1)+' KB';
    }

    function buildPreviewPage(asset, rawUrl, downloadUrl, fileContent) {
        const ext = path.extname(asset.originalName || '').slice(1).toLowerCase();
        const lang     = CODE_LANGS[ext];
        const isBinary = BINARY_EXTS.has(ext)  || asset.type === 'binary';
        const is3D     = MODEL_3D_EXTS.has(ext) || asset.type === '3d';
        const isViewable3D = MODEL_VIEWABLE.has(ext);
        const isCode   = !isBinary && !is3D && (lang || asset.type === 'code');
        const isImage  = !isBinary && !is3D && !isCode && (asset.type === 'image' || /^image\//.test(asset.mimeType));
        const isVideo  = !isBinary && !is3D && !isCode && (asset.type === 'video' || /^video\//.test(asset.mimeType));
        const isAudio  = !isBinary && !is3D && !isCode && (asset.type === 'audio' || /^audio\//.test(asset.mimeType));
        const isPdf    = !isBinary && !is3D && !isCode && asset.mimeType === 'application/pdf';
        const size     = fmtSize(asset.size);
        const typeLabel = is3D ? '3D' : (ext.toUpperCase() || (asset.type||'file').toUpperCase());
        const icon     = isImage?'🖼':isVideo?'🎬':isAudio?'🎵':isPdf?'📄':isCode?'💻':is3D?'🧊':isBinary?'⚙':'📁';

        const modelViewerScript = isViewable3D ? `<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js"></script>` : '';

        if (isCode && fileContent !== null) {
            return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escapeHtml(asset.originalName)} — TarcinCDN</title>
  <link rel="icon" type="image/png" href="/favicon.ico?v=3" />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
  <style>
    body { background: #0f1829; font-family: 'Ubuntu', sans-serif; margin: 0; padding: 0; display: flex; justify-content: center; align-items: flex-start; height: 100vh; width: 100vw; overflow: hidden; box-sizing: border-box; }
    .modal { background: #fff; width: 100%; height: 100%; display: flex; flex-direction: column; }
    .modal-head { padding: 16px 24px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e8eef6; background: #fff; }
    .modal-head-left { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .modal-head-right { display: flex; gap: 10px; flex-shrink: 0; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 9px 20px; border-radius: 9px; font-size: 13.5px; font-weight: 700; text-decoration: none; cursor: pointer; border: none; font-family: inherit; }
    .btn-ghost { background: #f0f5ff; color: #2563eb; }
    .btn-ghost:hover { background: #dbeafe; }
    .btn-icon { padding: 9px; }
    .modal-body { flex: 1; overflow: hidden; display: flex; flex-direction: column; background: #0f1829; }
    .code-lang { background: #2563eb; color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 11px; text-transform: uppercase; font-weight: 600; margin-left: 8px; }
    pre { margin: 0; padding: 20px 24px; color: #e2e8f0; overflow: auto; flex: 1; font-size: 13px; font-family: 'JetBrains Mono', 'Fira Code', monospace; line-height: 1.7; tab-size: 2; white-space: pre; }
    .icon { font-size: 18px; display: flex; align-items: center; justify-content: center; }
  </style>
</head>
<body>
  <div class="modal">
    <div class="modal-head">
      <div class="modal-head-left">
        <span class="material-symbols-outlined icon" style="color: #64748b">description</span>
        <span>${escapeHtml(asset.originalName)}</span>
        <span class="code-lang">${escapeHtml(ext.toUpperCase())}</span>
      </div>
      <div class="modal-head-right">
        <button class="btn btn-ghost btn-icon" title="Copy URL" onclick="navigator.clipboard.writeText('${escapeHtml(rawUrl)}').then(()=>{const icon = this.querySelector('.icon'); icon.textContent='check'; setTimeout(()=>icon.textContent='link',2000)})">
          <span class="material-symbols-outlined icon" style="font-size: 18px">link</span>
        </button>
        <a href="${escapeHtml(downloadUrl)}" download class="btn btn-ghost btn-icon" title="Download">
          <span class="material-symbols-outlined icon" style="font-size: 18px">download</span>
        </a>
      </div>
    </div>
    <div class="modal-body">
      <pre>${escapeHtml(fileContent)}</pre>
    </div>
  </div>
</body>
</html>`;
        }

        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escapeHtml(asset.originalName)} — TarcinCDN</title>
  <link rel="icon" type="image/png" href="/favicon.ico?v=3" />
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
  ${modelViewerScript}
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{height:100%}
    body{font-family:'Roboto',sans-serif;background:#f0f5ff;color:#0f172a;display:flex;flex-direction:column;min-height:100vh}
    .topbar{background:#fff;border-bottom:1px solid #e2e8f0;padding:0 24px;height:58px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;box-shadow:0 1px 4px rgba(0,0,0,0.06)}
    .brand{display:flex;align-items:center;font-weight:800;font-size:17px;color:#1e293b;text-decoration:none}
    .brand-logo{width:26px;height:26px;object-fit:contain;margin-right:10px}
    .topbar-right{display:flex;align-items:center;gap:10px}
    .btn{display:inline-flex;align-items:center;gap:7px;padding:9px 20px;border-radius:9px;font-size:13.5px;font-weight:700;text-decoration:none;border:none;cursor:pointer;transition:all .15s;font-family:inherit}
    .btn-primary{background:#2563eb;color:#fff}.btn-primary:hover{background:#1d4ed8}
    .btn-ghost{background:#f0f5ff;color:#2563eb;border:1.5px solid #dbeafe}.btn-ghost:hover{background:#dbeafe}
    .main{flex:1;display:flex;flex-direction:column;align-items:center;padding:28px 16px;gap:16px}
    .card{background:#fff;border-radius:18px;border:1.5px solid #e2e8f0;width:100%;max-width:980px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,0.08)}
    .card-head{padding:16px 24px;border-bottom:1px solid #e8eef6;display:flex;align-items:center;gap:14px;background:#fafbff}
    .file-icon-wrap{width:50px;height:50px;border-radius:13px;background:#eff6ff;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:24px}
    .file-info{flex:1;min-width:0}
    .file-name{font-size:15px;font-weight:700;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .file-meta{font-size:12px;color:#94a3b8;margin-top:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .badge{font-size:10.5px;font-weight:700;padding:2px 9px;border-radius:5px;text-transform:uppercase;background:#eff6ff;color:#2563eb}
    .badge.image{background:#f0fdf4;color:#16a34a}.badge.video{background:#f5f3ff;color:#7c3aed}
    .badge.audio{background:#fff7ed;color:#ea580c}.badge.binary{background:#fdf2f8;color:#9333ea}
    .badge.code{background:#f0fdf4;color:#059669}.badge.3d{background:#fdf4ff;color:#c026d3}
    .card-body{background:#fff}
    /* media */
    .media-wrap{display:flex;align-items:center;justify-content:center;padding:24px;background:#f8faff;min-height:240px}
    .media-wrap img{max-width:100%;max-height:72vh;border-radius:10px;object-fit:contain;box-shadow:0 4px 24px rgba(0,0,0,.1)}
    .media-wrap video,.media-wrap audio{max-width:100%;border-radius:10px;width:100%}
    .media-wrap iframe{width:100%;height:72vh;border:none;border-radius:0}
    /* code */
    .code-bar{background:#1e2d4a;padding:10px 20px;display:flex;align-items:center;gap:10px;font-size:12px;color:#94a3b8}
    .code-lang{background:#2563eb;color:#fff;padding:2px 10px;border-radius:5px;font-size:11px;font-weight:700;flex-shrink:0}
    pre.code-body{background:#0f1829;color:#e2e8f0;padding:24px;overflow:auto;font-family:'JetBrains Mono',monospace;font-size:13px;line-height:1.75;tab-size:2;white-space:pre;max-height:72vh;margin:0}
    /* 3D model-viewer */
    model-viewer{width:100%;height:520px;background:linear-gradient(135deg,#0f1829 0%,#1e2d4a 100%);--poster-color:transparent}
    .model-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:56px 24px;text-align:center;min-height:280px}
    /* download */
    .download-card{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:56px 24px;text-align:center;min-height:280px}
    .dl-icon{width:96px;height:96px;border-radius:22px;background:#f0f5ff;display:flex;align-items:center;justify-content:center;font-size:48px;margin-bottom:22px}
    .dl-title{font-size:20px;font-weight:800;color:#1e293b;margin-bottom:8px}
    .dl-sub{font-size:13.5px;color:#64748b;margin-bottom:28px}
    /* footer */
    .card-foot{border-top:1px solid #e8eef6;padding:13px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;background:#fafbff}
    .url-row{display:flex;align-items:center;gap:8px;flex:1;min-width:0}
    .url-text{font-size:11.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;font-family:'JetBrains Mono',monospace}
    .copy-btn{background:#eff6ff;color:#2563eb;border:none;padding:7px 14px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;transition:all .15s;white-space:nowrap;font-family:inherit}
    .copy-btn:hover{background:#2563eb;color:#fff}
  </style>
</head>
<body>
<div class="topbar">
  <a class="brand" href="/"><img src="/tarcin-cdn-logo.svg" class="brand-logo" alt="Logo"/>TarcinCDN</a>
  <div class="topbar-right">
    <a class="btn btn-primary" href="${escapeHtml(downloadUrl)}" download="${escapeHtml(asset.originalName)}">⬇ Download</a>
  </div>
</div>
<div class="main">
  <div class="card">
    <div class="card-head">
      <div class="file-icon-wrap">${icon}</div>
      <div class="file-info">
        <div class="file-name" title="${escapeHtml(asset.originalName)}">${escapeHtml(asset.originalName)}</div>
        <div class="file-meta">
          <span class="badge ${is3D?'3d':asset.type||'document'}">${typeLabel}</span>
          ${size?`<span>${size}</span>`:''}
          ${asset.mimeType?`<span>${escapeHtml(asset.mimeType)}</span>`:''}
        </div>
      </div>
    </div>
    <div class="card-body">
      ${isImage  ? `<div class="media-wrap"><img src="${escapeHtml(rawUrl)}" alt="${escapeHtml(asset.originalName)}"/></div>` : ''}
      ${isVideo  ? `<div class="media-wrap"><video src="${escapeHtml(rawUrl)}" controls></video></div>` : ''}
      ${isAudio  ? `<div class="media-wrap"><audio src="${escapeHtml(rawUrl)}" controls></audio></div>` : ''}
      ${isPdf    ? `<div class="media-wrap"><iframe src="${escapeHtml(rawUrl)}#toolbar=0"></iframe></div>` : ''}
      ${isCode && fileContent !== null ? `
        <div class="code-bar">
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(asset.originalName)}</span>
          <span class="code-lang">${escapeHtml(lang||ext.toUpperCase())}</span>
        </div>
        <pre class="code-body">${escapeHtml(fileContent)}</pre>` : ''}
      ${is3D && isViewable3D ? `
        <model-viewer src="${escapeHtml(rawUrl)}" alt="${escapeHtml(asset.originalName)}"
          camera-controls auto-rotate shadow-intensity="1" exposure="1"
          ar ar-modes="webxr scene-viewer quick-look"
          style="width:100%;height:520px">
          <div slot="poster" style="display:flex;align-items:center;justify-content:center;height:100%;color:#94a3b8;font-size:14px">Loading 3D model…</div>
        </model-viewer>` : ''}
      ${is3D && !isViewable3D ? `
        <div class="model-fallback">
          <div class="dl-icon">🧊</div>
          <div class="dl-title">${escapeHtml(asset.originalName)}</div>
          <div class="dl-sub">${ext.toUpperCase()} files cannot be previewed directly.<br>Export to <strong>.glb</strong> or <strong>.gltf</strong> format for browser preview.</div>
          <a class="btn btn-primary" href="${escapeHtml(downloadUrl)}" style="font-size:15px;padding:13px 32px">⬇ Download File</a>
        </div>` : ''}
      ${isBinary ? `
        <div class="download-card">
          <div class="dl-icon">⚙</div>
          <div class="dl-title">${escapeHtml(asset.originalName)}</div>
          <div class="dl-sub">This file cannot be previewed in the browser.${size?' · '+size:''}</div>
          <a class="btn btn-primary" href="${escapeHtml(downloadUrl)}" style="font-size:15px;padding:13px 32px">⬇ Download File</a>
        </div>` : ''}
      ${!isImage&&!isVideo&&!isAudio&&!isPdf&&!isCode&&!is3D&&!isBinary ? `
        <div class="download-card">
          <div class="dl-icon">📄</div>
          <div class="dl-title">${escapeHtml(asset.originalName)}</div>
          <div class="dl-sub">Preview not available for this file type.${size?' · '+size:''}</div>
          <a class="btn btn-primary" href="${escapeHtml(downloadUrl)}" style="font-size:15px;padding:13px 32px">⬇ Download File</a>
        </div>` : ''}
    </div>
    <div class="card-foot">
      <div class="url-row">
        <span class="url-text" id="cdn-url">${escapeHtml(rawUrl)}</span>
        <button class="copy-btn" title="Copy URL" style="display:flex;align-items:center;justify-content:center;padding:7px;min-width:32px" onclick="navigator.clipboard.writeText('${escapeHtml(rawUrl)}').then(()=>{const icon = this.querySelector('.icon'); icon.textContent='check'; setTimeout(()=>icon.textContent='link',2000)})">
          <span class="material-symbols-outlined icon" style="font-size: 16px; margin: 0">link</span>
        </button>
      </div>
    </div>
  </div>
</div>
</body></html>`;
    }

    async function findAssetByScopeAndFilename(AssetModel, scopeId, filename) {
        const mongoose = require('mongoose');
        const orFilters = [{ userId: scopeId }];
        if (mongoose.Types.ObjectId.isValid(scopeId)) {
            orFilters.push({ workspaceId: scopeId });
        }
        return AssetModel.findOne({ filename, $or: orFilters });
    }

    // 4a. /view/:userId/:filename — dedicated browser preview page (always HTML)
    app.get('/view/:userId/:filename', async (req, res) => {
        const { userId, filename } = req.params;
        const mongoose = require('mongoose');
        try {
            const cacheKeyMeta = `cache:asset_meta:${userId}:${filename}`;
            let asset = await getCached(cacheKeyMeta);
            if (!asset) {
                asset = await findAssetByScopeAndFilename(Asset, userId, filename);
                if (asset) setCached(cacheKeyMeta, asset, 2592000);
            }
            if (!asset) return res.status(404).send('<h2>File not found</h2>');

            const { provider, storageConfig } = await resolveAssetProvider(asset);
            const objInfo = await provider.getObjectInfo(asset, storageConfig);
            if (!objInfo) return res.status(404).send('<h2>File not found</h2>');

            const rawUrl      = `${req.protocol}://${req.get('host')}/cdn/${userId}/${filename}`;
            const downloadUrl = `${req.protocol}://${req.get('host')}/api/download/${userId}/${filename}`;
            const ext         = path.extname(asset.originalName || '').slice(1).toLowerCase();
            const isCode      = !BINARY_EXTS.has(ext) && !MODEL_3D_EXTS.has(ext) && (CODE_LANGS[ext] || asset.type === 'code');

            let fileContent = null;
            if (isCode) {
                try {
                    const chunks = [];
                    const stream = await provider.getReadStream(asset, null, storageConfig);
                    await new Promise((resolve, reject) => {
                        stream.on('data', d => chunks.push(d));
                        stream.on('end', resolve);
                        stream.on('error', reject);
                    });
                    const raw = Buffer.concat(chunks).toString('utf8');
                    fileContent = raw.length > 200000 ? raw.slice(0, 200000) + '\n\n[Truncated at 200 KB]' : raw;
                } catch { fileContent = '[Could not read file]'; }
            }

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            applyNoStoreHeaders(res);
            if (fileContent !== null) trackAssetViewAfterSuccessfulResponse(res, {
                app: req.app,
                userId,
                filename,
            });
            return res.send(buildPreviewPage(asset, rawUrl, downloadUrl, fileContent));
        } catch (err) {
            console.error('Preview error:', err);
            res.status(500).send('<h2>Preview error</h2>');
        }
    });

    function parseHttpRange(rangeHeader, totalLength) {
        if (!rangeHeader || !totalLength) return null;
        const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
        if (!match) return 'invalid';

        let start = match[1] === '' ? null : parseInt(match[1], 10);
        let end = match[2] === '' ? null : parseInt(match[2], 10);

        if (start === null && end === null) return 'invalid';
        if (start === null) {
            const suffixLen = end;
            if (!Number.isFinite(suffixLen) || suffixLen <= 0) return 'invalid';
            start = Math.max(0, totalLength - suffixLen);
            end = totalLength - 1;
        } else {
            if (!Number.isFinite(start) || start < 0 || start >= totalLength) return 'invalid';
            if (end === null || !Number.isFinite(end) || end >= totalLength) {
                end = totalLength - 1;
            }
            if (end < start) return 'invalid';
        }
        return { start, end };
    }

    function sendBufferWithRange(req, res, buffer, cacheHeader, options, userId, filename) {
        const rangeSpec = parseHttpRange(req.headers.range, buffer.length);
        if (rangeSpec === 'invalid') {
            res.setHeader('Content-Range', `bytes */${buffer.length}`);
            return res.status(416).end();
        }
        if (rangeSpec) {
            const slice = buffer.subarray(rangeSpec.start, rangeSpec.end + 1);
            res.setHeader('Content-Range', `bytes ${rangeSpec.start}-${rangeSpec.end}/${buffer.length}`);
            res.setHeader('Content-Length', slice.length);
            res.setHeader('X-Cache-Asset', cacheHeader);
            if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
                app: req.app,
                userId,
                filename,
                eventId: options.eventId,
            });
            return res.status(206).end(slice);
        }
        res.setHeader('Content-Length', buffer.length);
        res.setHeader('X-Cache-Asset', cacheHeader);
        if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
            app: req.app,
            userId,
            filename,
            eventId: options.eventId,
        });
        return res.end(buffer);
    }

    // Helper: stream a file from GridFS directly to response (with HTTP Range + optional WebP thumbnail)
    async function streamFromGridFS(req, res, filename, mimeType, userId, options = {}) {
        const mongoose = require('mongoose');
        const ext = path.extname(filename).toLowerCase();

        let contentType = mimeType;
        let asset = null;
        if (userId) {
            try {
                const cacheKeyMeta = `cache:asset_meta:${userId}:${filename}`;
                asset = await getCached(cacheKeyMeta);
                if (!asset) {
                    const Asset = require('./src/models/Asset');
                    asset = await findAssetByScopeAndFilename(Asset, userId, filename);
                    if (asset) setCached(cacheKeyMeta, asset, 2592000);
                }
                if (asset && asset.mimeType && !contentType) {
                    contentType = asset.mimeType;
                }
            } catch (err) {}
        }

        if (!contentType) {
            if (ext === '.csv') contentType = 'text/plain; charset=utf-8';
            else if (['.glb', '.gltf'].includes(ext)) contentType = 'model/gltf-binary';
            else if (ext === '.pdf') contentType = 'application/pdf';
            else if (ext === '.png') contentType = 'image/png';
            else if (['.jpg', '.jpeg'].includes(ext)) contentType = 'image/jpeg';
            else if (ext === '.mp4') contentType = 'video/mp4';
            else contentType = 'application/octet-stream';
        }

        const transformOpts = userId ? parseImageTransform(req, contentType) : null;
        const isVideoPosterEligible = Boolean(
            options.thumb &&
            userId &&
            contentType.startsWith('video/')
        );
        const variant = transformOpts ? transformOpts.variant : (isVideoPosterEligible ? 'thumb' : '');

        applyCdnHeaders(res, {
            contentType,
            filename,
            isTransformed: Boolean(transformOpts || isVideoPosterEligible),
            hasExplicitVersion: Boolean(req.query.v),
        });
        if (transformOpts?.varyAccept) {
            res.setHeader('Vary', 'Accept');
        }

        if (asset) {
            const etag = buildScopedEtag({ asset, variant });
            if (etag) {
                res.setHeader('ETag', etag);

                if (req.headers['if-none-match'] === etag) {
                    res.setHeader('X-Cache-Asset', 'HIT-304');
                    if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
                        app: req.app,
                        userId,
                        filename,
                        eventId: options.eventId,
                    });
                    return res.status(304).end();
                }
            }
        }

        const assetVer = asset?.updatedAt ? new Date(asset.updatedAt).getTime() : '0';
        const txCacheKey = transformOpts
            ? (transformOpts.isThumb
                ? `cache:asset_thumb:${userId}:${filename}:${assetVer}`
                : `cache:asset_tx:${userId}:${filename}:${assetVer}:${transformOpts.variant}`)
            : (isVideoPosterEligible ? `cache:asset_thumb:${userId}:${filename}:${assetVer}` : null);

        if (txCacheKey) {
            const cachedVariant = await getCachedBinary(txCacheKey);
            if (cachedVariant) {
                const variantType = transformOpts
                    ? (transformOpts.format === 'jpeg' ? 'image/jpeg' : `image/${transformOpts.format || 'webp'}`)
                    : 'image/webp';
                res.setHeader('Content-Type', variantType);
                res.setHeader('Content-Length', cachedVariant.length);
                res.setHeader('X-Cache-Asset', transformOpts?.isThumb || isVideoPosterEligible ? 'THUMB-HIT' : 'TX-HIT');
                return res.end(cachedVariant);
            }
        }

        const cacheKeyData = userId ? `cache:asset_data:${userId}:${filename}:${assetVer}` : null;
        const cachedBinary = cacheKeyData ? await getCachedBinary(cacheKeyData) : null;

        if (transformOpts && cachedBinary) {
            try {
                const { buffer: outBuf, contentType: outType } = await transformImageBuffer(cachedBinary, transformOpts);
                if (txCacheKey) setCachedBinary(txCacheKey, outBuf, 2592000);
                res.setHeader('Content-Type', outType);
                res.setHeader('Content-Length', outBuf.length);
                res.setHeader('X-Cache-Asset', transformOpts.isThumb ? 'THUMB-MISS' : 'TX-MISS');
                return res.end(outBuf);
            } catch {}
        }

        if (cachedBinary && !isVideoPosterEligible) {
            return sendBufferWithRange(req, res, cachedBinary, 'HIT', options, userId, filename);
        }

        const assetRef = asset || { storageProvider: 'gridfs', filename, storageKey: filename, userId };
        const { provider, storageConfig } = await resolveAssetProvider(assetRef);
        const objInfo = await provider.getObjectInfo(assetRef, storageConfig);
        if (!objInfo) return res.status(404).json({ message: 'File not found' });
        const file = { _id: objInfo.id, length: objInfo.size };

        if (!asset) {
            const etag = buildScopedEtag({ fileId: file._id, variant });
            if (etag) {
                res.setHeader('ETag', etag);

                if (req.headers['if-none-match'] === etag) {
                    res.setHeader('X-Cache-Asset', 'HIT-304');
                    if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
                        app: req.app,
                        userId,
                        filename,
                        eventId: options.eventId,
                    });
                    return res.status(304).end();
                }
            }
        }

        if ((transformOpts || isVideoPosterEligible) && file.length <= MAX_THUMBNAIL_SOURCE_BYTES) {
            try {
                let sourceBuffer = cachedBinary;
                if (!sourceBuffer) {
                    const chunks = [];
                    const sourceStream = await provider.getReadStream(assetRef, null, storageConfig);
                    sourceBuffer = await new Promise((resolve, reject) => {
                        sourceStream.on('data', (chunk) => chunks.push(chunk));
                        sourceStream.on('end', () => resolve(Buffer.concat(chunks)));
                        sourceStream.on('error', reject);
                    });
                    if (cacheKeyData && sourceBuffer.length <= MAX_REDIS_BINARY_BYTES) {
                        setCachedBinary(cacheKeyData, sourceBuffer, 2592000);
                    }
                }

                if (transformOpts) {
                    const { buffer: outBuf, contentType: outType } = await transformImageBuffer(sourceBuffer, transformOpts);
                    if (txCacheKey) setCachedBinary(txCacheKey, outBuf, 2592000);
                    res.setHeader('Content-Type', outType);
                    res.setHeader('Content-Length', outBuf.length);
                    res.setHeader('X-Cache-Asset', transformOpts.isThumb ? 'THUMB-MISS' : 'TX-MISS');
                    return res.end(outBuf);
                }

                if (isVideoPosterEligible) {
                    const posterBuf = await extractVideoPosterWebp(sourceBuffer, ext);
                    if (posterBuf) {
                        if (txCacheKey) setCachedBinary(txCacheKey, posterBuf, 2592000);
                        res.setHeader('Content-Type', 'image/webp');
                        res.setHeader('Content-Length', posterBuf.length);
                        res.setHeader('X-Cache-Asset', 'THUMB-MISS');
                        return res.end(posterBuf);
                    }
                }
            } catch {
                // Fall back to regular full stream if sharp/ffmpeg cannot decode this asset
            }
        }

        if (cachedBinary) {
            return sendBufferWithRange(req, res, cachedBinary, 'HIT', options, userId, filename);
        }

        const rangeSpec = parseHttpRange(req.headers.range, file.length);
        if (rangeSpec === 'invalid') {
            res.setHeader('Content-Range', `bytes */${file.length}`);
            return res.status(416).end();
        }

        if (rangeSpec) {
            const chunkLen = rangeSpec.end - rangeSpec.start + 1;
            res.setHeader('Content-Range', `bytes ${rangeSpec.start}-${rangeSpec.end}/${file.length}`);
            res.setHeader('Content-Length', chunkLen);
            res.setHeader('X-Cache-Asset', 'MISS');
            if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
                app: req.app,
                userId,
                filename,
                eventId: options.eventId,
            });
            res.status(206);
            const rangeStream = await provider.getReadStream(assetRef, {
                start: rangeSpec.start,
                end: rangeSpec.end,
            }, storageConfig);
            return rangeStream.pipe(res);
        }

        res.setHeader('Content-Length', file.length);
        res.setHeader('X-Cache-Asset', 'MISS');
        if (options.trackView) trackAssetViewAfterSuccessfulResponse(res, {
            app: req.app,
            userId,
            filename,
            eventId: options.eventId,
        });

        const stream = await provider.getReadStream(assetRef, null, storageConfig);
        if (cacheKeyData && file.length <= MAX_REDIS_BINARY_BYTES) {
            const chunks = [];
            stream.on('data', chunk => chunks.push(chunk));
            stream.on('end', () => {
                const fullBuffer = Buffer.concat(chunks);
                setCachedBinary(cacheKeyData, fullBuffer, 2592000);
            });
        }
        stream.pipe(res);
    }

    // 4b. /cdn/:userId/:filename — smart serving (navigation detection + GridFS stream)
    app.get('/cdn/:userId/:filename', async (req, res) => {
        const { userId, filename } = req.params;

        // View tracking is attached to successful streamed responses only.
        // Thumbnails, internal raw helper fetches, and later media range chunks are excluded.
        
        const fetchSite = req.headers['sec-fetch-site'] || '';
        const range = req.headers['range'] || '';
        const host = req.get('host') || '';
        const referer = req.headers.referer || '';
        const isInternalPlatform = fetchSite === 'same-origin' || (!!host && referer.includes(host));
        const isFirstChunk = !range || range.startsWith('bytes=0-');
        const isThumbnail = !!req.query.inline || !!req.query.thumb;
        const explicitView = req.query.view === '1';
        const isInternalRawWithoutView = !!req.query.raw && isInternalPlatform && !explicitView;
        const shouldTrackCdnView = req.method === 'GET' && !isThumbnail && !isInternalRawWithoutView && (!isInternalPlatform || explicitView) && isFirstChunk;
        const cdnViewOptions = {
            ...(shouldTrackCdnView ? { trackView: true, eventId: explicitView ? String(req.query.ve || '') : undefined } : {}),
            thumb: req.query.thumb === '1',
        };

        // Raw stream request (?raw=true): stream bytes and track only if explicitly render-marked.
        if (req.query.raw) return streamFromGridFS(req, res, filename, null, userId, cdnViewOptions);

        const accept = req.headers['accept'] || '';
        const dest = req.headers['sec-fetch-dest'] || '';
        const mode = req.headers['sec-fetch-mode'] || '';
        
        const expectsHtml = accept.includes('text/html') || accept.includes('application/xhtml+xml');
        const isDocument = dest === 'document';
        const isNavigate = mode === 'navigate';
        
        const fileExt = path.extname(filename).toLowerCase().slice(1);
        
        const isTopLevelNavigation = (isNavigate || isDocument || expectsHtml) && dest !== 'iframe';
        let cachedAsset = null;
        if (isTopLevelNavigation) {
            try {
                const cacheKeyMeta = `cache:asset_meta:${userId}:${filename}`;
                cachedAsset = await getCached(cacheKeyMeta);
                if (!cachedAsset) {
                    cachedAsset = await findAssetByScopeAndFilename(Asset, userId, filename);
                    if (cachedAsset) setCached(cacheKeyMeta, cachedAsset, 2592000);
                }
            } catch (err) {}
        }
        const originalExt = cachedAsset?.originalName ? path.extname(cachedAsset.originalName).toLowerCase().slice(1) : '';
        let ext = originalExt || fileExt;
        if (cachedAsset?.mimeType) {
            if (cachedAsset.mimeType === 'application/pdf') ext = 'pdf';
            else if (cachedAsset.mimeType === 'video/mp4') ext = 'mp4';
            else if (cachedAsset.mimeType === 'video/webm') ext = 'webm';
            else if (cachedAsset.mimeType === 'audio/mpeg') ext = 'mp3';
            else if (cachedAsset.mimeType === 'audio/wav') ext = 'wav';
            else if (cachedAsset.mimeType.startsWith('image/') && !['png','jpg','jpeg','gif','webp','svg','avif','ico'].includes(ext)) ext = 'png';
        }
        const isNativeMedia = ['png','jpg','jpeg','gif','webp','svg','avif','ico','mp4','webm','mp3','wav','ogg','pdf'].includes(ext);

        if (isTopLevelNavigation && isNativeMedia) {
            const escapeHtml = (unsafe) => (unsafe||'').toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
            const displayName = cachedAsset?.originalName || filename;
            const viewEventId = `${userId}:${filename}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
            const htmlVer = cachedAsset?.updatedAt ? new Date(cachedAsset.updatedAt).getTime() : Date.now();
            const rawUrl = `${req.protocol}://${req.get('host')}/cdn/${userId}/${filename}?raw=true&v=${encodeURIComponent(htmlVer)}&view=1&ve=${encodeURIComponent(viewEventId)}`;
            const downloadUrl = `/api/download/${userId}/${filename}`;
            let mediaHtml = '';
            if (ext === 'pdf') {
                mediaHtml = `<iframe src="${rawUrl}#toolbar=0" style="border:none; width:100%; height:100%; display:block;"></iframe>`;
            } else if (['mp4','webm','ogg'].includes(ext)) {
                mediaHtml = `<video src="${rawUrl}" controls autoplay style="max-width:100%; max-height:100%; outline:none; display:block; margin:auto;"></video>`;
            } else if (['mp3','wav'].includes(ext)) {
                mediaHtml = `<audio src="${rawUrl}" controls autoplay style="outline:none; display:block; margin:auto;"></audio>`;
            } else {
                mediaHtml = `<img src="${rawUrl}" style="display:block; margin:auto; max-width:100%; max-height:100%; object-fit:contain;" />`;
            }
            const bg = ext === 'pdf' ? '#525659' : '#0e0e0e';
            const showTopbar = false;
            const topbarHtml = showTopbar ? `<div class="topbar"><a href="/" class="brand"><img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" class="brand-logo">${escapeHtml(displayName)}</a><div class="topbar-right"><a href="${escapeHtml(downloadUrl)}" download class="btn btn-primary" title="Download"><span class="material-symbols-outlined" style="font-size:19px">download</span></a></div></div>` : '';
            const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>TarcinCDN - ${escapeHtml(displayName)}</title><link rel="icon" type="image/png" href="/favicon.ico?v=5" /><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" /><style>body,html{margin:0;padding:0;width:100%;height:100vh;display:flex;flex-direction:column;overflow:hidden;background:${bg};font-family:'Ubuntu',sans-serif}.topbar{background:#fff;border-bottom:1px solid #e2e8f0;padding:0 24px;height:58px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;box-shadow:0 1px 4px rgba(0,0,0,.06)}.brand{display:flex;align-items:center;font-weight:800;font-size:17px;color:#1e293b;text-decoration:none}.brand-logo{width:26px;height:26px;object-fit:contain;margin-right:10px}.topbar-right{display:flex;align-items:center;gap:10px}.btn{display:inline-flex;align-items:center;gap:7px;padding:9px 20px;border-radius:9px;font-size:13.5px;font-weight:700;text-decoration:none;border:none;cursor:pointer;transition:all .15s;font-family:inherit}.btn-primary{background:#2563eb;color:#fff}.btn-primary:hover{background:#1d4ed8}.media-container{flex:1;display:flex;overflow:hidden;justify-content:center;align-items:center}</style></head><body>${topbarHtml}<div class="media-container">${mediaHtml}</div></body></html>`;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            applyNoStoreHeaders(res);
            return res.send(html);
        }

        if (isTopLevelNavigation && !isNativeMedia) {
            applyNoStoreHeaders(res);
            return res.redirect(302, `/view/${userId}/${filename}`);
        }

        const isMediaDest = ['image', 'video', 'audio', 'script', 'style', 'font', 'track'].includes(dest);
        const isMediaExt = ['png','jpg','jpeg','gif','webp','svg','avif','ico','mp4','webm','mp3','wav','ogg','css','js','woff','woff2','ttf','eot'].includes(fileExt);
        const isBinaryExt = BINARY_EXTS.has(fileExt);
        const isFileNativeMedia = ['png','jpg','jpeg','gif','webp','svg','avif','ico','mp4','webm','mp3','wav','ogg','pdf'].includes(fileExt);

        // All remaining cases: stream directly from GridFS and track successful real views.
        if (isBinaryExt || isNativeMedia || isFileNativeMedia || dest === 'iframe' || isMediaExt || isMediaDest) {
            return streamFromGridFS(req, res, filename, null, userId, cdnViewOptions);
        }

        applyNoStoreHeaders(res);
        return res.redirect(302, `/view/${userId}/${filename}`);
    });


    // 5. Dynamic Express Routes (Variables handled in Express, NOT Next.js brackets)
    app.get('/api/download/:userId/:filename', async (req, res) => {
        const mongoose = require('mongoose');
        const AssetModel = require('./src/models/Asset');
        const { userId, filename } = req.params;

        // Downloads do NOT count as views — the /view/[id] page tracks views explicitly

        try {
            const cacheKeyMeta = `cache:asset_meta:${userId}:${filename}`;
            let asset = await getCached(cacheKeyMeta);
            if (!asset) {
                asset = await findAssetByScopeAndFilename(AssetModel, userId, filename);
                if (asset) setCached(cacheKeyMeta, asset, 2592000);
            }
            const downloadName = asset?.originalName || filename;
            res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(downloadName)}"`);
            res.setHeader('Content-Type', asset?.mimeType || 'application/octet-stream');

            const assetVer = asset?.updatedAt ? new Date(asset.updatedAt).getTime() : '0';
            applyNoStoreHeaders(res);
            const cacheKeyData = `cache:asset_data:${userId}:${filename}:${assetVer}`;
            const cachedBinary = await getCachedBinary(cacheKeyData);
            if (cachedBinary) {
                res.setHeader('Content-Length', cachedBinary.length);
                res.setHeader('X-Cache-Asset', 'HIT');
                trackAssetViewAfterSuccessfulResponse(res, {
                    app: req.app,
                    userId,
                    filename,
                });
                return res.send(cachedBinary);
            }

            const assetRef = asset || { storageProvider: 'gridfs', filename, storageKey: filename, userId };
            const { provider, storageConfig } = await resolveAssetProvider(assetRef);
            const objInfo = await provider.getObjectInfo(assetRef, storageConfig);
            if (!objInfo) return res.status(404).json({ message: 'File not found' });
            res.setHeader('Content-Length', objInfo.size);
            res.setHeader('X-Cache-Asset', 'MISS');
            trackAssetViewAfterSuccessfulResponse(res, {
                app: req.app,
                userId,
                filename,
            });

            const stream = await provider.getReadStream(assetRef, null, storageConfig);
            if (objInfo.size <= MAX_REDIS_BINARY_BYTES) {
                const chunks = [];
                stream.on('data', chunk => chunks.push(chunk));
                stream.on('end', () => {
                    const fullBuffer = Buffer.concat(chunks);
                    setCachedBinary(cacheKeyData, fullBuffer, 2592000);
                });
            }
            stream.pipe(res);
        } catch (err) {
            console.error('Download Error:', err);
            if (!res.headersSent) res.status(500).json({ message: 'Internal server error' });
        }
    });

    // 6. Standard API Routes (Express intercepts these)
    app.use('/api/auth', authRoutes);
    app.use('/api/images', imageRoutes);
    app.use('/api/folders', folderRoutes);
    app.use('/api/admin', adminRoutes);
    app.get('/api/integrations/gdrive/callback', gdriveOAuthCallback);
    app.use('/api/trash', trashRoutes);
    app.use('/api/workspaces', workspaceRoutes);
    app.use('/api/notifications', notificationRoutes);
    app.use('/api/convert', convertRoutes);
    app.use('/api/upload-by-path', pathUploadRoutes);
    app.use('/api/by-path', pathOperationRoutes);
    app.use('/api/uploads', chunkUploadRoutes);
    app.use('/api/webhooks', webhookRoutes);

    app.get('/healthz', (req, res) => {
        res.status(200).json({ status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
    });

    app.get('/readyz', async (req, res) => {
        const mongoReady = mongoose.connection.readyState === 1;
        const redisReady = await pingRedis();
        const statusCode = mongoReady ? 200 : 503;
        res.status(statusCode).json({
            status: mongoReady ? 'ready' : 'not_ready',
            dependencies: {
                mongodb: mongoReady ? 'connected' : 'disconnected',
                redis: redisReady ? 'connected' : 'degraded',
            },
            timestamp: new Date().toISOString(),
        });
    });

    app.get('/api/health', (req, res) => {
        res.json({ status: 'ok', message: 'ImageCDN API is running' });
    });

    // 7. Next.js Catch-All (including /dashboard/* handled natively by /dashboard/[...slug])

    // 8. CRITICAL: Next.js Catch-All
    // If the request didn't match ANY of the Express routes above, 
    // it MUST be a frontend UI request. Pass it to Next.js.
    app.get('/favicon.ico', (req, res) => {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(path.join(__dirname, 'public', 'favicon.png'));
    });

    app.all('*', (req, res) => {
        return handle(req, res);
    });

    // 9. Start Server (Bound to the HTTP server instance)
    if (process.env.DISABLE_BACKGROUND_JOBS !== 'true') {
        startTrashPurgeScheduler();
    }

    server.listen(PORT, () => {
        console.log(`INFO: Unified Application running on http://localhost:${PORT}`);
    });
});
