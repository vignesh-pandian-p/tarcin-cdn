const path = require('path');
const Asset = require('../models/Asset');
const { checkQuotaHeadroom } = require('./quotaHelper');

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB per asset
const MULTIPART_OVERHEAD_ALLOWANCE = 64 * 1024; // 64 KB tolerance when estimating from Content-Length

function parseHeaderFileSize(req) {
    const rawFileSize = req.headers['x-file-size'];
    if (rawFileSize !== undefined) {
        const parsed = Number(rawFileSize);
        if (Number.isFinite(parsed) && parsed >= 0) {
            return { size: parsed, exact: true };
        }
    }
    const rawContentLength = req.headers['content-length'];
    if (rawContentLength !== undefined) {
        const parsed = Number(rawContentLength);
        if (Number.isFinite(parsed) && parsed >= 0) {
            return { size: parsed, exact: false };
        }
    }
    return null;
}

function decodeHeaderName(rawName) {
    if (!rawName || typeof rawName !== 'string') return '';
    try {
        return decodeURIComponent(rawName).trim();
    } catch {
        return rawName.trim();
    }
}

/**
 * Express middleware that runs BEFORE Multer streams bytes to storage.
 * Validates declared file size against max upload limit & user quota, and
 * optionally rejects duplicate active filenames when X-Original-Name is sent.
 */
function createPreUploadGuard({ checkDuplicate = true } = {}) {
    return async function preUploadGuard(req, res, next) {
        try {
            const sizeInfo = parseHeaderFileSize(req);
            if (sizeInfo) {
                const maxAllowed = sizeInfo.exact
                    ? MAX_UPLOAD_BYTES
                    : MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_ALLOWANCE;

                if (sizeInfo.size > maxAllowed) {
                    return res.status(413).json({
                        message: 'File too large. Maximum size is 100 MB.',
                    });
                }

                const quotaEstimate = sizeInfo.exact
                    ? sizeInfo.size
                    : Math.max(0, sizeInfo.size - MULTIPART_OVERHEAD_ALLOWANCE);

                if (req.user?.userId && quotaEstimate > 0) {
                    const headroom = await checkQuotaHeadroom(req.user.userId, quotaEstimate);
                    if (!headroom.ok) {
                        return res.status(400).json({ message: 'Storage limit exceeded' });
                    }
                }
            }

            if (checkDuplicate && req.user?.userId) {
                const originalName = decodeHeaderName(req.headers['x-original-name']);
                if (originalName) {
                    const rawFolderId = req.headers['x-folder-id'];
                    const rawWorkspaceId = req.headers['x-workspace-id'];
                    const folderId = rawFolderId && rawFolderId !== 'null' && rawFolderId !== 'undefined' ? rawFolderId : null;
                    const workspaceId = rawWorkspaceId && rawWorkspaceId !== 'null' && rawWorkspaceId !== 'undefined' ? rawWorkspaceId : null;

                    const filter = {
                        originalName,
                        folderId,
                        workspaceId,
                        isTrashed: { $ne: true },
                    };
                    if (!workspaceId) {
                        filter.userId = req.user.userId;
                    }

                    const existingAsset = await Asset.findOne(filter, { _id: 1 }).lean();
                    if (existingAsset) {
                        return res.status(400).json({ message: 'File name already exists' });
                    }
                }
            }

            return next();
        } catch (err) {
            console.error('[preUploadGuard] error:', err);
            return next();
        }
    };
}

/**
 * Helper to validate MIME/extension size rules once file metadata arrives.
 */
function isOversizedDocument(mimeType, originalName, sizeBytes) {
    const ext = path.extname(originalName || '').toLowerCase();
    const isMedia = String(mimeType || '').startsWith('image/') ||
        String(mimeType || '').startsWith('video/') ||
        String(mimeType || '').startsWith('audio/');
    return !isMedia && !['.exe', '.msi', '.dmg', '.apk'].includes(ext) && sizeBytes > MAX_UPLOAD_BYTES;
}

module.exports = {
    createPreUploadGuard,
    isOversizedDocument,
    MAX_UPLOAD_BYTES,
};
