const path = require('path');

const ACTIVE_MARKUP_TYPES = ['text/html', 'application/xhtml+xml', 'image/svg+xml', 'text/xml', 'application/xml'];

/**
 * Determine whether a MIME type or filename can execute scripts if rendered inline.
 */
function isScriptableContentType(contentType = '', filename = '') {
    const normalized = String(contentType).split(';')[0].trim().toLowerCase();
    if (ACTIVE_MARKUP_TYPES.includes(normalized)) return true;

    const ext = path.extname(String(filename || '')).toLowerCase();
    return ['.html', '.htm', '.xhtml', '.svg', '.svgz', '.xml'].includes(ext);
}

/**
 * Build an ETag that isolates transformed/thumbnail variants from the original binary.
 */
function buildScopedEtag({ asset, fileId, variant = '' }) {
    let base = '';
    if (asset && asset._id) {
        const version = asset.updatedAt ? new Date(asset.updatedAt).getTime() : '';
        base = version ? `${asset._id.toString()}-${version}` : asset._id.toString();
    } else if (fileId) {
        base = String(fileId);
    }
    if (!base) return null;
    return variant ? `"${base}:${variant}"` : `"${base}"`;
}

/**
 * Disable browser, reverse-proxy, and Cloudflare edge caching for mutable responses.
 */
function applyNoStoreHeaders(res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
}

/**
 * Apply security, caching, range, and CORS headers to raw CDN asset responses.
 * Mutable constant URLs (without ?v=) disable browser & CDN edge caching so
 * in-place replacements propagate immediately.
 */
function applyCdnHeaders(res, { contentType, filename = '', isTransformed = false, hasExplicitVersion = false } = {}) {
    const safeContentType = contentType || 'application/octet-stream';
    res.setHeader('Content-Type', safeContentType);
    res.setHeader('Content-Disposition', 'inline');

    if (hasExplicitVersion) {
        res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    } else {
        applyNoStoreHeaders(res);
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Accept-Ranges', 'bytes');

    // Sandbox SVG/HTML/XML documents so uploaded assets cannot run scripts on the app origin
    if (isScriptableContentType(safeContentType, filename)) {
        res.setHeader('Content-Security-Policy', 'sandbox');
    }
}

/**
 * Resolve the public CDN base URL, preferring cookieless CDN_PUBLIC_ORIGIN when configured.
 */
function getCdnBaseUrl() {
    if (process.env.CDN_PUBLIC_ORIGIN) {
        const origin = String(process.env.CDN_PUBLIC_ORIGIN).replace(/\/+$/, '');
        return origin.endsWith('/cdn') ? origin : `${origin}/cdn`;
    }
    return String(process.env.CDN_BASE_URL || 'http://localhost:3000/cdn').replace(/\/+$/, '');
}

module.exports = {
    isScriptableContentType,
    buildScopedEtag,
    applyNoStoreHeaders,
    applyCdnHeaders,
    getCdnBaseUrl,
};
