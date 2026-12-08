const Redis = require('ioredis');

// Connect to Redis (defaults to localhost:6379 if REDIS_URL is not set)
const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// We configure maxRetriesPerRequest to null so that we can handle timeouts gracefully
// without it throwing uncatchable errors in ioredis 5+
let redisClient = null;
let isRedisConnected = false;

if (process.env.REDIS_DISABLED === 'true') {
    // Skip Redis background sockets in offline unit/integration tests
} else try {
    redisClient = new Redis(redisUrl, {
        maxRetriesPerRequest: 1, // Don't retry heavily
        connectTimeout: 2000,
        commandTimeout: 2000, // Reject commands after 2 seconds if Redis hangs/is unresponsive
        enableOfflineQueue: false, // Drop commands if Redis is offline (fallback to DB immediately)
        retryStrategy: (times) => {
            // Reconnect after 3 seconds if disconnected
            return Math.min(times * 100, 3000);
        }
    });

    redisClient.on('connect', () => {
        console.log('INFO: Connected to Redis successfully.');
        isRedisConnected = true;
    });

    redisClient.on('error', (err) => {
        if (isRedisConnected) {
            console.warn(`WARN: Redis connection error: ${err.message}. Falling back to DB.`);
        }
        isRedisConnected = false;
    });
} catch (err) {
    console.warn(`WARN: Failed to initialize Redis client: ${err.message}. Running without cache.`);
}

/**
 * Handle cache errors by suspending cache operations temporarily until reconnection.
 * @param {Error} err 
 */
function handleCacheError(err) {
    if (isRedisConnected) {
        console.warn(`WARN: Redis command failed: ${err.message}. Suspending cache operations to fallback to MongoDB.`);
        isRedisConnected = false;
    }
}

/**
 * Get a parsed JSON value from Redis.
 * @param {string} key 
 * @returns {Promise<any>} The parsed object, or null if cache miss or Redis is down.
 */
async function getCached(key) {
    if (!isRedisConnected || !redisClient) return null;
    try {
        const data = await redisClient.get(key);
        if (!data) return null;
        return JSON.parse(data);
    } catch (err) {
        // Log locally, but do not throw. Graceful fallback.
        console.error(`Redis GET error for key ${key}:`, err.message);
        handleCacheError(err);
        return null;
    }
}

/**
 * Set a JSON value in Redis with a TTL.
 * @param {string} key 
 * @param {any} value 
 * @param {number} ttlSeconds 
 */
async function setCached(key, value, ttlSeconds = 300) {
    if (!isRedisConnected || !redisClient) return;
    try {
        await redisClient.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (err) {
        console.error(`Redis SET error for key ${key}:`, err.message);
        handleCacheError(err);
    }
}

/**
 * Delete one or more keys from Redis.
 * @param {string|string[]} keys 
 */
async function invalidateCached(keys) {
    if (!isRedisConnected || !redisClient) return;
    try {
        if (Array.isArray(keys)) {
            if (keys.length > 0) await redisClient.del(...keys);
        } else {
            await redisClient.del(keys);
        }
    } catch (err) {
        console.error(`Redis DEL error:`, err.message);
        handleCacheError(err);
    }
}

/**
 * Add a key to a Redis set (useful for grouping keys for bulk invalidation)
 * @param {string} setName 
 * @param {string} key 
 * @param {number} setTtlSeconds Optional TTL for the set itself
 */
async function trackKeyInSet(setName, key, setTtlSeconds = 3600) {
    if (!isRedisConnected || !redisClient) return;
    try {
        await redisClient.sadd(setName, key);
        await redisClient.expire(setName, setTtlSeconds);
    } catch (err) {
        console.error(`Redis SADD error for set ${setName}:`, err.message);
        handleCacheError(err);
    }
}

/**
 * Invalidate all keys tracked in a specific set, then delete the set.
 * @param {string} setName 
 */
async function invalidateSet(setName) {
    if (!isRedisConnected || !redisClient) return;
    try {
        const keys = await redisClient.smembers(setName);
        if (keys && keys.length > 0) {
            await redisClient.del(...keys);
        }
        await redisClient.del(setName);
    } catch (err) {
        console.error(`Redis invalidateSet error for set ${setName}:`, err.message);
        handleCacheError(err);
    }
}

// ==========================================
// BINARY ASSET CACHING (30 DAY PRIORITY)
// ==========================================

/**
 * Get binary asset from Redis.
 * @param {string} key 
 * @returns {Promise<Buffer|null>} The binary buffer, or null if cache miss.
 */
async function getCachedBinary(key) {
    if (!isRedisConnected || !redisClient) return null;
    try {
        const data = await redisClient.getBuffer(key);
        return data;
    } catch (err) {
        console.error(`Redis getBuffer error for key ${key}:`, err.message);
        handleCacheError(err);
        return null;
    }
}

/**
 * Set binary asset in Redis.
 * @param {string} key 
 * @param {Buffer} buffer 
 * @param {number} ttlSeconds Default to 30 days (2592000 seconds)
 */
async function setCachedBinary(key, buffer, ttlSeconds = 2592000) {
    if (!isRedisConnected || !redisClient) return;
    try {
        await redisClient.setex(key, ttlSeconds, buffer);
    } catch (err) {
        console.error(`Redis setBuffer error for key ${key}:`, err.message);
        handleCacheError(err);
    }
}

async function pingRedis() {
    if (!isRedisConnected || !redisClient) return false;
    try {
        const pong = await redisClient.ping();
        return pong === 'PONG';
    } catch {
        return false;
    }
}

module.exports = {
    redisClient,
    isRedisConnected: () => isRedisConnected,
    pingRedis,
    getCached,
    setCached,
    invalidateCached,
    trackKeyInSet,
    invalidateSet,
    getCachedBinary,
    setCachedBinary
};
