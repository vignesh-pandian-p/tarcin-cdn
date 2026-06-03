const { getCached, setCached, isRedisConnected } = require('../utils/redisCache');

/**
 * Express middleware to cache responses.
 * 
 * @param {number} ttlSeconds Time to live in seconds
 * @param {function} keyGenerator Optional function(req) that returns the cache key. 
 *                                If not provided, it generates a key based on URL and query params.
 */
function cacheMiddleware(ttlSeconds = 300, keyGenerator = null) {
    return async (req, res, next) => {
        // Skip caching if Redis is offline
        if (!isRedisConnected()) {
            return next();
        }

        let cacheKey;
        if (keyGenerator) {
            cacheKey = keyGenerator(req);
        } else {
            // Default key generation (e.g., method + base path + query params)
            // Incorporates user ID if available, so users don't see each other's data
            const userPart = req.user ? `usr:${req.user.userId}:` : '';
            cacheKey = `cache:route:${userPart}${req.method}:${req.originalUrl || req.url}`;
        }

        // Add a safety check in case keyGenerator returns null (meaning skip cache)
        if (!cacheKey) {
            return next();
        }

        try {
            const cachedResponse = await getCached(cacheKey);
            if (cachedResponse) {
                // If it's cached, return it directly
                // Assuming it's JSON because that's what our API returns primarily
                res.setHeader('X-Cache', 'HIT');
                return res.json(cachedResponse);
            }
        } catch (err) {
            console.error('Cache middleware get error:', err);
        }

        // Cache miss: We need to intercept res.json and res.send
        const originalJson = res.json.bind(res);
        const originalSend = res.send.bind(res);

        res.setHeader('X-Cache', 'MISS');

        res.json = (body) => {
            // Only cache successful responses (2xx)
            if (res.statusCode >= 200 && res.statusCode < 300) {
                setCached(cacheKey, body, ttlSeconds).catch(err => {
                    console.error('Cache middleware set error:', err);
                });
            }
            return originalJson(body);
        };

        // If they use res.send for JSON (sometimes happens)
        res.send = (body) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                // Check if the content type is JSON before caching
                if (res.get('Content-Type') && res.get('Content-Type').includes('application/json')) {
                    try {
                        const parsedBody = typeof body === 'string' ? JSON.parse(body) : body;
                        setCached(cacheKey, parsedBody, ttlSeconds).catch(err => {});
                    } catch (e) {
                        // Not valid JSON, skip caching
                    }
                }
            }
            return originalSend(body);
        };

        next();
    };
}

module.exports = cacheMiddleware;
