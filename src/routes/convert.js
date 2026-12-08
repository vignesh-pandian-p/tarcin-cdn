const express = require('express');
const path = require('path');
const AdmZip = require('adm-zip');
const mongoose = require('mongoose');
const { convertOfficeToPdf } = require('../utils/convertWorker');
const Asset = require('../models/Asset');
const { escapeHtml, spreadsheetFileToHtmlSections } = require('../utils/spreadsheetHtml');
const { getCachedBinary, setCachedBinary } = require('../utils/redisCache');
const { trackAssetViewAfterSuccessfulResponse } = require('../utils/analyticsTracker');
const { resolveAssetProvider } = require('../storage');

// ── Ensure LibreOffice's program dir is in PATH so libreoffice-convert finds soffice ──
const libreOfficeBin = process.env.LIBREOFFICE_PATH
    ? path.dirname(process.env.LIBREOFFICE_PATH)      // extract dir from full exe path
    : 'C:\\Program Files\\LibreOffice\\program';       // Windows default fallback

if (!process.env.PATH.includes(libreOfficeBin)) {
    process.env.PATH = libreOfficeBin + path.delimiter + process.env.PATH;
    console.log('[convert] LibreOffice added to PATH:', libreOfficeBin);
}

const router = express.Router();

const authMiddleware = require('../middleware/auth');

const optionalAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        req.user = null;
        return next();
    }
    authMiddleware(req, res, next);
};

function shouldTrackConversionRequest(req) {
    const host = req.get('host') || '';
    const referer = req.headers.referer || '';
    const fetchSite = req.headers['sec-fetch-site'] || '';
    const explicitView = req.query.view === '1';
    const isInternalPlatform = fetchSite === 'same-origin' || (!!host && referer.includes(host));

    return req.method === 'GET' && (!isInternalPlatform || explicitView);
}

/**
 * GET /api/convert/:assetId
 *
 * Converts a file to a browser-friendly format:
 *   .docx / .doc / .pptx / .ppt  →  PDF  (via libreoffice-convert)
 *   .xlsx / .csv                 →  HTML (via exceljs)
 *   .zip                         →  JSON file list (via adm-zip)
 */
router.get('/:assetId', optionalAuth, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.assetId);
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        if (asset.isTrashed) return res.status(410).json({ message: 'Asset is in trash' });

        const mime = asset.mimeType;
        const isOfficeDoc = [
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ].includes(mime);
        const analyticsOptions = shouldTrackConversionRequest(req)
            ? { app: req.app, assetId: asset._id, eventId: String(req.query.ve || '') }
            : null;

        // NOTE: Analytics is attached to successful conversion responses only.

        const { provider, storageConfig } = await resolveAssetProvider(asset);
        const objInfo = await provider.getObjectInfo(asset, storageConfig);
        if (!objInfo) {
            return res.status(404).json({ message: 'File not found in storage' });
        }

        // Helper to read provider stream into a buffer
        const getBuffer = async () => {
            const stream = await provider.getReadStream(asset, null, storageConfig);
            return new Promise((resolve, reject) => {
                const chunks = [];
                stream.on('data', chunk => chunks.push(chunk));
                stream.on('error', err => reject(err));
                stream.on('end', () => resolve(Buffer.concat(chunks)));
            });
        };



        // ──────────────────────────────────────────────
        // 1. DOCX / DOC / PPTX / PPT  →  PDF
        // ──────────────────────────────────────────────




        if (isOfficeDoc) {
            try {
                const cacheKey = `cache:convert:pdf:${asset._id}`;
                let pdfBuf = await getCachedBinary(cacheKey);

                if (pdfBuf) {
                    res.set('X-Cache-Asset', 'HIT');
                } else {
                    const inputBuf = await getBuffer();
                    pdfBuf = await convertOfficeToPdf(inputBuf, { dedupeKey: cacheKey });
                    setCachedBinary(cacheKey, pdfBuf, 2592000);
                }

                res.set('Content-Type', 'application/pdf');
                res.set('Content-Disposition', `inline; filename="${encodeURIComponent(asset.originalName)}.pdf"`);
                if (req.query.v) {
                    res.set('Cache-Control', 'public, max-age=2592000');
                } else {
                    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                    res.set('CDN-Cache-Control', 'no-store');
                    res.set('Cloudflare-CDN-Cache-Control', 'no-store');
                }
                if (analyticsOptions) trackAssetViewAfterSuccessfulResponse(res, analyticsOptions);
                return res.end(pdfBuf);
            } catch (err) {
                console.error('[convert] LibreOffice error:', err.message);
                return res.status(500).json({
                    message: 'PDF conversion failed. Ensure LibreOffice is installed on the server.',
                    detail: err.message,
                });
            }
        }

        // ──────────────────────────────────────────────
        // 2. XLSX / CSV  →  Styled HTML
        // ──────────────────────────────────────────────
        const isSpreadsheet = [
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/csv',
        ].includes(mime);

        if (isSpreadsheet) {
            try {
                const inputBuf = await getBuffer();
                const sheets = await spreadsheetFileToHtmlSections(inputBuf, asset.filename);

                // Build tab buttons + sheet content
                let tabButtons = '';
                let sheetSections = '';

                sheets.forEach((sheet, idx) => {
                    tabButtons += `<button class="tab-btn ${idx === 0 ? 'active' : ''}" onclick="showSheet(${idx})">${escapeHtml(sheet.name)}</button>`;
                    sheetSections += `<div class="sheet-section" id="sheet-${idx}">${sheet.tableHtml}</div>`;
                });

                const toolbarId = 'tb';
                const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(asset.originalName)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size: 13px; background: #fff; color: #202124; }
    #layout { display: flex; flex-direction: column; height: 100%; }
    #toolbar { flex-shrink: 0; background: #f8f9fa; border-bottom: 2px solid #dadce0; padding: 8px 16px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .filename { font-weight: 700; font-size: 13px; color: #1a73e8; margin-right: 8px; }
    .tab-btn { padding: 4px 14px; border: 1px solid #dadce0; border-radius: 16px; background: #fff; color: #3c4043; cursor: pointer; font-size: 12px; transition: all 0.15s; }
    .tab-btn:hover { background: #e8f0fe; border-color: #1a73e8; color: #1a73e8; }
    .tab-btn.active { background: #1a73e8; color: #fff; border-color: #1a73e8; }
    #scroller { flex: 1; overflow: auto; }
    .sheet-section { display: none; }
    .sheet-section.active { display: block; }
    table { border-collapse: collapse; min-width: 100%; width: max-content; }
    td, th { border: 1px solid #e0e0e0; padding: 6px 12px; white-space: nowrap; font-size: 12.5px; }
    thead th { background: #e8eaf0; font-weight: 700; color: #1e293b; position: sticky; top: 0; z-index: 5; border-bottom: 2px solid #c7cde0; }
    tbody tr:nth-child(even) td { background: #f9f9f9; }
    tbody tr:hover td { background: #e8f0fe; }
  </style>
</head>
<body>
  <div id="layout">
    <div id="toolbar">
      <span class="filename">${escapeHtml(asset.originalName)}</span>
      ${tabButtons}
    </div>
    <div id="scroller">
      ${sheetSections}
    </div>
  </div>
  <script>
    // Show first sheet on load
    var sections = document.querySelectorAll('.sheet-section');
    if (sections.length > 0) sections[0].classList.add('active');
    function showSheet(idx) {
      sections.forEach(function(el, i) { el.classList.toggle('active', i === idx); });
      document.querySelectorAll('.tab-btn').forEach(function(btn, i) { btn.classList.toggle('active', i === idx); });
    }
  </script>
</body>
</html>`;

                res.set('Content-Type', 'text/html; charset=utf-8');
                res.set('Content-Disposition', 'inline');
                res.set('Cache-Control', 'no-cache');
                if (analyticsOptions) trackAssetViewAfterSuccessfulResponse(res, analyticsOptions);
                return res.send(fullHtml);
            } catch (err) {
                console.error('[convert] Spreadsheet error:', err.message);
                return res.status(500).json({ message: 'Spreadsheet conversion failed', detail: err.message });
            }
        }

        // ──────────────────────────────────────────────
        // 3. ZIP  →  JSON file listing
        // ──────────────────────────────────────────────
        const isZip = ['application/zip', 'application/x-zip-compressed'].includes(mime);

        if (isZip) {
            try {
                const inputBuf = await getBuffer();
                const zip = new AdmZip(inputBuf);
                const entries = zip.getEntries().map(e => ({
                    name: e.entryName,
                    size: e.header.size,
                    compressedSize: e.header.compressedSize,
                    isDirectory: e.isDirectory,
                    date: e.header.time ? new Date(e.header.time).toISOString() : null,
                }));

                if (analyticsOptions) trackAssetViewAfterSuccessfulResponse(res, analyticsOptions);
                return res.json({
                    filename: asset.originalName,
                    totalEntries: entries.length,
                    totalSize: entries.reduce((s, e) => s + (e.size || 0), 0),
                    entries,
                });
            } catch (err) {
                console.error('[convert] ZIP error:', err.message);
                return res.status(500).json({ message: 'Could not read ZIP file', detail: err.message });
            }
        }

        // Unsupported type
        return res.status(400).json({ message: 'No conversion available for this file type' });

    } catch (err) {
        console.error('[convert] Unhandled error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
