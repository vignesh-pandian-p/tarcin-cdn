/**
 * Sets baseline HTTP security headers across API and static responses.
 */
function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
}

/**
 * Lightweight in-memory fixed-window rate limiter keyed by client IP.
 */
function createRateLimiter({ windowMs, max, message }) {
    const hits = new Map();

    const cleanupTimer = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (entry.resetAt <= now) {
                hits.delete(key);
            }
        }
    }, windowMs);
    if (typeof cleanupTimer.unref === 'function') {
        cleanupTimer.unref();
    }

    return (req, res, next) => {
        const now = Date.now();
        const key = req.ip || req.socket?.remoteAddress || 'unknown';
        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        const remaining = Math.max(0, max - entry.count);
        const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);
        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(remaining));
        res.setHeader('RateLimit-Reset', String(resetSeconds));

        if (entry.count > max) {
            return res.status(429).json({
                message: message || 'Too many requests, please try again later.',
            });
        }

        next();
    };
}

module.exports = { securityHeaders, createRateLimiter };
