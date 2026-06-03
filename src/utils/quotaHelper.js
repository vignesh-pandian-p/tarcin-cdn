const mongoose = require('mongoose');
const User = require('../models/User');

/**
 * Update user storage quota
 * @param {string} userId - The user's UUID (from session/token)
 * @param {number} bytes - Number of bytes to add/subtract
 * @param {string} action - 'add' or 'subtract'
 * @returns {Promise<Object>} Updated user document
 */
async function updateUserUsage(userId, bytes, action = 'add') {
    try {
        if (!userId || !bytes || bytes <= 0) {
            console.warn('Invalid parameters for updateUserUsage:', { userId, bytes, action });
            return null;
        }

        // ✅ KEY FIX: Query by userId (String/UUID), NOT by _id (MongoDB ObjectId)
        const updateObj = action === 'add' 
            ? { $inc: { usedBytes: bytes } }
            : { $inc: { usedBytes: -bytes } };

        const result = await User.findOneAndUpdate(
            { userId: userId }, // Query by userId field (String/UUID)
            updateObj,
            { 
                returnDocument: 'after', // ✅ Fixed: Changed from 'new' to 'returnDocument'
                runValidators: false
            }
        );

        if (!result) {
            console.warn(`⚠️  User not found with userId: ${userId}`);
            return null;
        }

        const { invalidateCached } = require('./redisCache');
        await invalidateCached(`cache:user:${userId}`);

        console.log(`✓ Quota updated for user ${userId}: ${action}ed ${bytes} bytes (Total: ${result.usedBytes} bytes)`);
        return result;
    } catch (err) {
        console.error(`✗ Failed to update quota for user ${userId}:`, err.message);
        throw err;
    }
}

module.exports = { updateUserUsage };