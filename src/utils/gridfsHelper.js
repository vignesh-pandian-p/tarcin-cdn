const mongoose = require('mongoose');

/**
 * Delete a single file from GridFS by its stored filename.
 * Silently ignores if the file is not found (already deleted).
 */
async function deleteGridFSFile(filename) {
    if (!filename || !mongoose.connection.db) return;
    try {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
        const files = await bucket.find({ filename }).toArray();
        for (const file of files) {
            await bucket.delete(file._id);
        }
    } catch (err) {
        console.warn(`[GridFS] Could not delete file "${filename}":`, err.message);
    }
}

/**
 * Delete all GridFS files belonging to a specific userId.
 */
async function deleteUserGridFSFiles(userId) {
    if (!userId || !mongoose.connection.db) return;
    try {
        const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'assets' });
        const files = await bucket.find({ 'metadata.userId': userId }).toArray();
        for (const file of files) {
            await bucket.delete(file._id);
        }
    } catch (err) {
        console.warn(`[GridFS] Could not delete files for user "${userId}":`, err.message);
    }
}

module.exports = { deleteGridFSFile, deleteUserGridFSFiles };
