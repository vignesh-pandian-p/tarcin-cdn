const fs = require('fs');
const path = require('path');

const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': { label: 'JPEG', category: 'image', extensions: ['.jpg', '.jpeg', '.jpe'] },
    'image/png': { label: 'PNG', category: 'image', extensions: ['.png'] },
    'image/gif': { label: 'GIF', category: 'image', extensions: ['.gif'] },
    'image/webp': { label: 'WebP', category: 'image', extensions: ['.webp'] },
    'image/svg+xml': { label: 'SVG', category: 'image', extensions: ['.svg'] },
    'image/bmp': { label: 'BMP', category: 'image', extensions: ['.bmp'] },
};

const ALLOWED_DOCUMENT_TYPES = {
    'application/pdf': { label: 'PDF', category: 'pdf', extensions: ['.pdf'] },
    'text/plain': { label: 'TXT', category: 'document', extensions: ['.txt'] },
    'text/csv': { label: 'CSV', category: 'document', extensions: ['.csv'] },
    'text/markdown': { label: 'MD', category: 'document', extensions: ['.md'] },
    'application/json': { label: 'JSON', category: 'document', extensions: ['.json'] },
    'application/msword': { label: 'DOC', category: 'document', extensions: ['.doc'] },
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { label: 'DOCX', category: 'document', extensions: ['.docx'] },
    'application/vnd.ms-excel': { label: 'XLS', category: 'document', extensions: ['.xls'] },
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { label: 'XLSX', category: 'document', extensions: ['.xlsx'] },
    'application/vnd.ms-powerpoint': { label: 'PPT', category: 'document', extensions: ['.ppt'] },
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': { label: 'PPTX', category: 'document', extensions: ['.pptx'] },
};

const ALLOWED_MEDIA_TYPES = {
    'video/mp4': { label: 'MP4', category: 'video', extensions: ['.mp4'] },
    'video/webm': { label: 'WebM', category: 'video', extensions: ['.webm'] },
    'video/quicktime': { label: 'MOV', category: 'video', extensions: ['.mov'] },
    'audio/mpeg': { label: 'MP3', category: 'audio', extensions: ['.mp3'] },
    'audio/wav': { label: 'WAV', category: 'audio', extensions: ['.wav'] },
    'audio/ogg': { label: 'OGG', category: 'audio', extensions: ['.ogg'] },
    'audio/mp4': { label: 'M4A', category: 'audio', extensions: ['.m4a'] },
};

const ALLOWED_FILE_TYPES = {
    ...ALLOWED_IMAGE_TYPES,
    ...ALLOWED_DOCUMENT_TYPES,
    ...ALLOWED_MEDIA_TYPES,
};

/**
 * Normalize common browser/OS MIME quirks (e.g. .csv sent as application/vnd.ms-excel, .md as text/plain or octet-stream).
 */
function normalizeUploadMime(rawMime, originalname = '') {
    const ext = path.extname(originalname || '').toLowerCase();
    const mime = String(rawMime || '').toLowerCase();

    if (ext === '.csv' && (mime === 'application/vnd.ms-excel' || mime === 'text/plain' || mime === 'application/octet-stream')) {
        return 'text/csv';
    }
    if (ext === '.md' && (mime === 'text/plain' || mime === 'text/x-markdown' || mime === 'application/octet-stream')) {
        return 'text/markdown';
    }
    if (ext === '.json' && (mime === 'text/plain' || mime === 'application/octet-stream')) {
        return 'application/json';
    }
    if (ext === '.m4a' && mime === 'audio/x-m4a') {
        return 'audio/mp4';
    }
    if (ext === '.wav' && (mime === 'audio/x-wav' || mime === 'audio/wave')) {
        return 'audio/wav';
    }
    return mime;
}

/**
 * Resolve a path safely within baseDir, throwing if traversal escapes baseDir.
 */
function resolveSafePath(baseDir, ...segments) {
    const resolvedRoot = path.resolve(baseDir);
    const resolvedTarget = path.resolve(resolvedRoot, ...segments);
    if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(resolvedRoot + path.sep)) {
        throw new Error('Invalid file path');
    }
    return resolvedTarget;
}

function isZipSignature(slice, bytesRead) {
    return bytesRead >= 4 && slice[0] === 0x50 && slice[1] === 0x4b && (slice[2] === 0x03 || slice[2] === 0x05);
}

function isOle2Signature(slice, bytesRead) {
    const ole = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    return bytesRead >= 8 && ole.every((b, idx) => slice[idx] === b);
}

/**
 * Verify file magic bytes on disk so spoofed extensions or MIME headers are rejected.
 */
async function matchesMagicBytes(filePath, mimeType) {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const maxRead = mimeType === 'image/svg+xml' || mimeType.startsWith('text/') || mimeType === 'application/json' ? 4096 : 32;
        const buffer = Buffer.alloc(maxRead);
        const { bytesRead } = await handle.read(buffer, 0, maxRead, 0);
        const slice = buffer.subarray(0, bytesRead);

        if (mimeType === 'image/png') {
            const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
            return bytesRead >= 8 && sig.every((b, idx) => slice[idx] === b);
        }
        if (mimeType === 'image/jpeg') {
            return bytesRead >= 3 && slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff;
        }
        if (mimeType === 'image/gif') {
            const header = slice.subarray(0, 6).toString('ascii');
            return header === 'GIF87a' || header === 'GIF89a';
        }
        if (mimeType === 'image/webp') {
            return (
                bytesRead >= 12 &&
                slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
                slice.subarray(8, 12).toString('ascii') === 'WEBP'
            );
        }
        if (mimeType === 'image/bmp') {
            return bytesRead >= 2 && slice[0] === 0x42 && slice[1] === 0x4d;
        }
        if (mimeType === 'image/svg+xml') {
            if (bytesRead === 0 || slice.includes(0)) return false;
            const text = slice
                .toString('utf8')
                .replace(/^\uFEFF/, '')
                .replace(/<!--[\s\S]*?-->/g, '')
                .trimStart();
            return /^(<\?xml[\s\S]*?\?>\s*)?(<!DOCTYPE[\s\S]*?>\s*)?<svg[\s>]/i.test(text);
        }
        if (mimeType === 'application/pdf') {
            return bytesRead >= 5 && slice.subarray(0, 5).toString('ascii') === '%PDF-';
        }
        if (
            mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
            mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        ) {
            return isZipSignature(slice, bytesRead);
        }
        if (
            mimeType === 'application/msword' ||
            mimeType === 'application/vnd.ms-excel' ||
            mimeType === 'application/vnd.ms-powerpoint'
        ) {
            return isOle2Signature(slice, bytesRead);
        }
        if (mimeType === 'text/plain' || mimeType === 'text/csv' || mimeType === 'text/markdown' || mimeType === 'application/json') {
            if (slice.includes(0)) return false;
            if (mimeType === 'application/json') {
                const trimmed = slice.toString('utf8').replace(/^\uFEFF/, '').trimStart();
                if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
                    return false;
                }
                const stat = await handle.stat();
                if (stat.size <= 5 * 1024 * 1024) {
                    try {
                        const rawJson = await fs.promises.readFile(filePath, 'utf8');
                        JSON.parse(rawJson.replace(/^\uFEFF/, ''));
                    } catch {
                        return false;
                    }
                }
                return true;
            }
            return true;
        }
        if (mimeType === 'video/mp4' || mimeType === 'video/quicktime' || mimeType === 'audio/mp4') {
            if (bytesRead < 12) return false;
            const box = slice.subarray(4, 8).toString('ascii');
            return box === 'ftyp' || box === 'moov' || box === 'mdat' || box === 'wide' || box === 'free';
        }
        if (mimeType === 'video/webm') {
            return bytesRead >= 4 && slice[0] === 0x1a && slice[1] === 0x45 && slice[2] === 0xdf && slice[3] === 0xa3;
        }
        if (mimeType === 'audio/mpeg') {
            if (bytesRead >= 3 && slice.subarray(0, 3).toString('ascii') === 'ID3') return true;
            return bytesRead >= 2 && slice[0] === 0xff && (slice[1] & 0xe0) === 0xe0;
        }
        if (mimeType === 'audio/wav') {
            return (
                bytesRead >= 12 &&
                slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
                slice.subarray(8, 12).toString('ascii') === 'WAVE'
            );
        }
        if (mimeType === 'audio/ogg') {
            return bytesRead >= 4 && slice.subarray(0, 4).toString('ascii') === 'OggS';
        }
        return false;
    } finally {
        await handle.close();
    }
}

/**
 * Sanitize a display filename: strip directory prefixes, control chars, angle brackets, and clamp length.
 */
function sanitizeOriginalFilename(rawName = '') {
    const base = path.basename(String(rawName || 'asset')).replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
    const clean = base || 'asset';
    if (clean.length <= 200) return clean;
    const ext = path.extname(clean).slice(0, 20);
    return `${clean.slice(0, 200 - ext.length)}${ext}`;
}

const MAX_SVG_BYTES = 10 * 1024 * 1024;
const DANGEROUS_SVG_TAGS = 'script|foreignObject|iframe|object|embed|applet|meta|base|animate|animateTransform|animateMotion|set|handler|listener';

/**
 * Strip scriptable elements, SMIL animation/event payloads, event handlers, and dangerous URIs from SVG markup.
 */
function sanitizeSvgContent(rawSvg) {
    if (typeof rawSvg !== 'string' || rawSvg.includes('\u0000') || Buffer.byteLength(rawSvg, 'utf8') > MAX_SVG_BYTES) {
        return null;
    }

    let cleaned = rawSvg
        .replace(/^\uFEFF/, '')
        .replace(/<\?xml-stylesheet[\s\S]*?\?>/gi, '');

    const pairedTagRe = new RegExp(`<\\s*(${DANGEROUS_SVG_TAGS})\\b[^>]*>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>`, 'gi');
    const singleTagRe = new RegExp(`<\\s*\\/?\\s*(?:${DANGEROUS_SVG_TAGS})\\b[^>]*\\/?\\s*>`, 'gi');

    let prev;
    let passes = 0;
    do {
        prev = cleaned;
        cleaned = cleaned.replace(pairedTagRe, '').replace(singleTagRe, '');
        passes++;
    } while (cleaned !== prev && passes < 5);

    cleaned = cleaned
        .replace(/(^|[\s/])on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, (_, sep) => (sep === '/' ? ' ' : sep))
        .replace(
            /\b(href|xlink:href|src|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
            (match, attr, dq, sq, bare) => {
                const val = (dq ?? sq ?? bare ?? '').trim();
                const normalized = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
                if (normalized.startsWith('data:')) {
                    const safeRasterData = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(normalized);
                    return safeRasterData ? match : `${attr}="#"`;
                }
                if (
                    normalized.startsWith('javascript:') ||
                    normalized.startsWith('vbscript:')
                ) {
                    return `${attr}="#"`;
                }
                return match;
            }
        )
        .replace(/expression\s*\([^)]*\)/gi, '')
        .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript|data):[^)]*\)/gi, 'url(#)');

    const withoutComments = cleaned.replace(/<!--[\s\S]*?-->/g, '').trimStart();
    if (!/^(<\?xml[\s\S]*?\?>\s*)?(<!DOCTYPE[\s\S]*?>\s*)?<svg[\s>]/i.test(withoutComments)) {
        return null;
    }

    return cleaned;
}

/**
 * Sanitize an SVG file on disk in-place and return its new byte size.
 */
async function sanitizeSvgFile(filePath) {
    const stat = await fs.promises.stat(filePath);
    if (stat.size > MAX_SVG_BYTES) {
        return null;
    }
    const raw = await fs.promises.readFile(filePath, 'utf8');
    const cleaned = sanitizeSvgContent(raw);
    if (!cleaned) {
        return null;
    }
    const buf = Buffer.from(cleaned, 'utf8');
    await fs.promises.writeFile(filePath, buf);
    return buf.length;
}

module.exports = {
    ALLOWED_IMAGE_TYPES,
    ALLOWED_FILE_TYPES,
    normalizeUploadMime,
    sanitizeOriginalFilename,
    resolveSafePath,
    matchesMagicBytes,
    sanitizeSvgContent,
    sanitizeSvgFile,
};
