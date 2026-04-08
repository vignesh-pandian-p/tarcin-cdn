const express = require('express');
const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const XLSX = require('xlsx');
const authMiddleware = require('../middleware/auth');
const Asset = require('../models/Asset');
const Workspace = require('../models/Workspace');

// ── Ensure LibreOffice's program dir is in PATH so libreoffice-convert finds soffice ──
const libreOfficeBin = process.env.LIBREOFFICE_PATH
    ? path.dirname(process.env.LIBREOFFICE_PATH)      // extract dir from full exe path
    : 'C:\\Program Files\\LibreOffice\\program';       // Windows default fallback

if (!process.env.PATH.includes(libreOfficeBin)) {
    process.env.PATH = libreOfficeBin + path.delimiter + process.env.PATH;
    console.log('[convert] LibreOffice added to PATH:', libreOfficeBin);
}

const router = express.Router();
const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };

// Helper: check if user can access the asset
async function canAccess(asset, userId) {
    if (asset.workspaceId) {
        const workspace = await Workspace.findById(asset.workspaceId);
        const member = workspace?.members.find(m => m.userId === userId);
        return !!(member && roleHierarchy[member.role] >= roleHierarchy['Viewer']);
    }
    return asset.userId === userId;
}

/**
 * GET /api/convert/:assetId
 *
 * Converts a file to a browser-friendly format:
 *   .docx / .doc / .pptx / .ppt  →  PDF  (via libreoffice-convert)
 *   .xlsx / .xls / .csv          →  HTML (via xlsx library)
 *   .zip                         →  JSON file list (via adm-zip)
 */
router.get('/:assetId', authMiddleware, async (req, res) => {
    try {
        const asset = await Asset.findById(req.params.assetId);
        if (!asset) return res.status(404).json({ message: 'Asset not found' });
        if (asset.isTrashed) return res.status(410).json({ message: 'Asset is in trash' });

        const allowed = await canAccess(asset, req.user.userId);
        if (!allowed) return res.status(403).json({ message: 'Forbidden' });

        const filePath = path.join(__dirname, '..', 'uploads', asset.userId, asset.filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'File not found on disk' });
        }

        const mime = asset.mimeType;

        // ──────────────────────────────────────────────
        // 1. DOCX / DOC / PPTX / PPT  →  PDF
        // ──────────────────────────────────────────────
        const isOfficeDoc = [
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ].includes(mime);

        if (isOfficeDoc) {
            try {
                const libre = require('libreoffice-convert');
                const { promisify } = require('util');
                const libreConvert = promisify(libre.convert);

                const inputBuf = fs.readFileSync(filePath);
                const pdfBuf = await libreConvert(inputBuf, '.pdf', undefined);

                res.set('Content-Type', 'application/pdf');
                res.set('Content-Disposition', `inline; filename="${encodeURIComponent(asset.originalName)}.pdf"`);
                res.set('Cache-Control', 'no-cache');
                return res.send(pdfBuf);
            } catch (err) {
                console.error('[convert] LibreOffice error:', err.message);
                return res.status(500).json({
                    message: 'PDF conversion failed. Ensure LibreOffice is installed on the server.',
                    detail: err.message,
                });
            }
        }

        // ──────────────────────────────────────────────
        // 2. XLSX / XLS / CSV  →  Styled HTML
        // ──────────────────────────────────────────────
        const isSpreadsheet = [
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/csv',
        ].includes(mime);

        if (isSpreadsheet) {
            try {
                const workbook = XLSX.readFile(filePath);
                const sheetNames = workbook.SheetNames;

                // Build tab buttons + sheet content
                let tabButtons = '';
                let sheetSections = '';

                sheetNames.forEach((name, idx) => {
                    const tableHtml = XLSX.utils.sheet_to_html(workbook.Sheets[name], { id: `sheet-table-${idx}` });
                    tabButtons += `<button class="tab-btn ${idx === 0 ? 'active' : ''}" onclick="showSheet(${idx})">${name}</button>`;
                    sheetSections += `
                        <div class="sheet-section" id="sheet-${idx}" style="display:${idx === 0 ? 'block' : 'none'}">
                            ${tableHtml}
                        </div>`;
                });

                const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${asset.originalName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size: 13px; background: #fff; color: #202124; }
    .toolbar { background: #f8f9fa; border-bottom: 1px solid #dadce0; padding: 8px 16px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; position: sticky; top: 0; z-index: 10; }
    .filename { font-weight: 600; font-size: 13px; color: #1a73e8; margin-right: 8px; }
    .tab-btn {
      padding: 4px 14px; border: 1px solid #dadce0; border-radius: 16px;
      background: #fff; color: #3c4043; cursor: pointer; font-size: 12px;
      transition: all 0.15s;
    }
    .tab-btn:hover { background: #e8f0fe; border-color: #1a73e8; color: #1a73e8; }
    .tab-btn.active { background: #1a73e8; color: #fff; border-color: #1a73e8; }
    .content { padding: 0; overflow-x: auto; }
    .sheet-section { overflow-x: auto; }
    table { border-collapse: collapse; min-width: 100%; }
    td, th { border: 1px solid #e0e0e0; padding: 5px 10px; white-space: nowrap; font-size: 12px; }
    th, thead td { background: #f1f3f4; font-weight: 600; color: #202124; position: sticky; top: 42px; z-index: 5; }
    tr:nth-child(even) td { background: #f9f9f9; }
    tr:hover td { background: #e8f0fe; }
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="filename">${asset.originalName}</span>
    ${tabButtons}
  </div>
  <div class="content">
    ${sheetSections}
  </div>
  <script>
    function showSheet(idx) {
      document.querySelectorAll('.sheet-section').forEach(function(el, i) {
        el.style.display = i === idx ? 'block' : 'none';
      });
      document.querySelectorAll('.tab-btn').forEach(function(btn, i) {
        btn.classList.toggle('active', i === idx);
      });
    }
  </script>
</body>
</html>`;

                res.set('Content-Type', 'text/html; charset=utf-8');
                res.set('Content-Disposition', 'inline');
                res.set('Cache-Control', 'no-cache');
                return res.send(fullHtml);
            } catch (err) {
                console.error('[convert] XLSX error:', err.message);
                return res.status(500).json({ message: 'Spreadsheet conversion failed', detail: err.message });
            }
        }

        // ──────────────────────────────────────────────
        // 3. ZIP  →  JSON file listing
        // ──────────────────────────────────────────────
        const isZip = ['application/zip', 'application/x-zip-compressed'].includes(mime);

        if (isZip) {
            try {
                const zip = new AdmZip(filePath);
                const entries = zip.getEntries().map(e => ({
                    name: e.entryName,
                    size: e.header.size,
                    compressedSize: e.header.compressedSize,
                    isDirectory: e.isDirectory,
                    date: e.header.time ? new Date(e.header.time).toISOString() : null,
                }));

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
