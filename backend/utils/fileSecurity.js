const fs = require('fs');
const path = require('path');

const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': { label: 'JPEG', extensions: ['.jpg', '.jpeg', '.jpe'] },
    'image/png': { label: 'PNG', extensions: ['.png'] },
    'image/gif': { label: 'GIF', extensions: ['.gif'] },
    'image/webp': { label: 'WebP', extensions: ['.webp'] },
    'image/svg+xml': { label: 'SVG', extensions: ['.svg'] },
    'image/bmp': { label: 'BMP', extensions: ['.bmp'] },
};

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

/**
 * Verify file magic bytes on disk so spoofed extensions or MIME headers are rejected.
 */
async function matchesMagicBytes(filePath, mimeType) {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const maxRead = mimeType === 'image/svg+xml' ? 4096 : 16;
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
        return false;
    } finally {
        await handle.close();
    }
}

/**
 * Strip scriptable elements, event handlers, and dangerous URIs from SVG markup.
 */
function sanitizeSvgContent(rawSvg) {
    if (typeof rawSvg !== 'string' || rawSvg.includes('\u0000')) {
        return null;
    }

    let cleaned = rawSvg
        .replace(/^\uFEFF/, '')
        .replace(/<\?xml-stylesheet[\s\S]*?\?>/gi, '')
        // Remove scriptable container elements (paired and self-closing)
        .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|meta|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
        .replace(/<\s*(script|foreignObject|iframe|object|embed|applet|meta|base)\b[^>]*\/?\s*>/gi, '')
        // Remove inline event handlers (onload, onclick, onerror, etc.)
        .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        // Neutralize javascript:/vbscript:/dangerous data: URIs in href/xlink:href/src/action/formaction
        .replace(
            /\b(href|xlink:href|src|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
            (match, attr, dq, sq, bare) => {
                const val = (dq ?? sq ?? bare ?? '').trim();
                const normalized = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
                if (
                    normalized.startsWith('javascript:') ||
                    normalized.startsWith('vbscript:') ||
                    normalized.startsWith('data:text/html') ||
                    normalized.startsWith('data:application/')
                ) {
                    return `${attr}="#"`;
                }
                return match;
            }
        )
        // Neutralize CSS expression() and javascript: inside style attributes or <style> tags
        .replace(/expression\s*\([^)]*\)/gi, '')
        .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript):[^)]*\)/gi, 'url(#)');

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
    resolveSafePath,
    matchesMagicBytes,
    sanitizeSvgContent,
    sanitizeSvgFile,
};
