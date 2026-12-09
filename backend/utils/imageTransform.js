const crypto = require('crypto');
const sharp = require('sharp');

const ALLOWED_FORMATS = new Set(['webp', 'avif', 'jpeg', 'jpg', 'png']);
const MAX_CONCURRENT_TRANSFORMS = 4;
let activeTransforms = 0;
const waitQueue = [];

function acquireTransformSlot() {
    if (activeTransforms < MAX_CONCURRENT_TRANSFORMS) {
        activeTransforms++;
        return Promise.resolve();
    }
    return new Promise((resolve) => {
        waitQueue.push(resolve);
    });
}

function releaseTransformSlot() {
    const next = waitQueue.shift();
    if (next) {
        next();
    } else {
        activeTransforms = Math.max(0, activeTransforms - 1);
    }
}

function clampInt(raw, min, max) {
    if (raw === undefined || raw === null || raw === '') return null;
    const n = parseInt(String(raw), 10);
    if (!Number.isFinite(n)) return null;
    return Math.min(max, Math.max(min, n));
}

function negotiateAutoFormat(acceptHeader = '') {
    const accept = String(acceptHeader).toLowerCase();
    if (accept.includes('image/avif')) return 'avif';
    if (accept.includes('image/webp')) return 'webp';
    return 'webp';
}

function mimeFromExt(ext = '') {
    const clean = ext.toLowerCase();
    if (clean === '.jpg' || clean === '.jpeg' || clean === '.jpe') return 'image/jpeg';
    if (clean === '.png') return 'image/png';
    if (clean === '.webp') return 'image/webp';
    if (clean === '.gif') return 'image/gif';
    if (clean === '.bmp') return 'image/bmp';
    if (clean === '.svg') return 'image/svg+xml';
    return '';
}

/**
 * Parse ?thumb=1 and dynamic ?w=&h=&q=&format= CDN optimization parameters.
 * Returns null if no raster transformation is requested or contentType is not transformable.
 */
function parseImageTransform(req, contentType = '') {
    const mime = String(contentType || '').toLowerCase();
    const isTransformableRaster =
        mime.startsWith('image/') &&
        !mime.includes('svg') &&
        !mime.includes('x-icon') &&
        !mime.includes('vnd.microsoft.icon');

    if (!isTransformableRaster) return null;

    const q = req?.query || {};
    const hasCustomParams = q.w !== undefined || q.h !== undefined || q.q !== undefined || q.format !== undefined;
    const isThumb = q.thumb === '1' && !hasCustomParams;

    if (!isThumb && !hasCustomParams) return null;

    if (isThumb) {
        return {
            isThumb: true,
            width: 360,
            height: null,
            quality: 78,
            format: 'webp',
            varyAccept: false,
            variant: 'thumb',
        };
    }

    const width = clampInt(q.w, 16, 4096);
    const height = clampInt(q.h, 16, 4096);
    const quality = clampInt(q.q, 10, 95) ?? 82;

    const rawFormat = typeof q.format === 'string' ? q.format.trim().toLowerCase() : '';
    let varyAccept = false;
    let format = null;

    if (rawFormat === 'auto') {
        varyAccept = true;
        format = negotiateAutoFormat(req?.headers?.accept || '');
    } else if (ALLOWED_FORMATS.has(rawFormat)) {
        format = rawFormat === 'jpg' ? 'jpeg' : rawFormat;
    } else if (width || height || q.q !== undefined) {
        format = 'webp';
    }

    if (!width && !height && !format && q.q === undefined) {
        return null;
    }

    const spec = `w${width || 'auto'}-h${height || 'auto'}-q${quality}-f${format || 'orig'}`;
    const digest = crypto.createHash('sha1').update(spec).digest('hex').slice(0, 8);
    return {
        isThumb: false,
        width,
        height,
        quality,
        format: format || 'webp',
        varyAccept,
        variant: `tx-${digest}`,
        spec,
    };
}

/**
 * Transform an image buffer with sharp under bounded concurrency.
 */
async function transformImageBuffer(sourceBuffer, opts) {
    await acquireTransformSlot();
    try {
        let pipeline = sharp(sourceBuffer).rotate();
        if (opts.width || opts.height) {
            pipeline = pipeline.resize({
                ...(opts.width ? { width: opts.width } : {}),
                ...(opts.height ? { height: opts.height } : {}),
                fit: opts.width && opts.height ? 'cover' : 'inside',
                withoutEnlargement: true,
            });
        }

        const quality = opts.quality || 82;
        if (opts.format === 'avif') {
            pipeline = pipeline.avif({ quality });
        } else if (opts.format === 'jpeg') {
            pipeline = pipeline.jpeg({ quality, mozjpeg: true });
        } else if (opts.format === 'png') {
            pipeline = pipeline.png({ compressionLevel: 8 });
        } else {
            pipeline = pipeline.webp({ quality });
        }

        const buffer = await pipeline.toBuffer();
        const contentType = opts.format === 'jpeg' ? 'image/jpeg' : `image/${opts.format || 'webp'}`;
        return { buffer, contentType };
    } finally {
        releaseTransformSlot();
    }
}

module.exports = {
    mimeFromExt,
    parseImageTransform,
    transformImageBuffer,
};
