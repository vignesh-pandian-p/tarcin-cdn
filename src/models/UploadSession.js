const mongoose = require('mongoose');

const uploadSessionSchema = new mongoose.Schema({
    uploadId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    userId: {
        type: String,
        required: true,
        index: true,
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
        default: null,
    },
    folderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
        default: null,
    },
    replaceAssetId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Asset',
        default: null,
    },
    originalName: {
        type: String,
        required: true,
    },
    mimeType: {
        type: String,
        default: 'application/octet-stream',
    },
    totalSize: {
        type: Number,
        required: true,
    },
    chunkSize: {
        type: Number,
        required: true,
    },
    totalChunks: {
        type: Number,
        required: true,
    },
    uploadedChunks: {
        type: [Number],
        default: [],
    },
    storageProvider: {
        type: String,
        enum: ['gridfs', 's3', 'gdrive'],
        default: 'gridfs',
    },
    tempDir: {
        type: String,
        required: true,
    },
    status: {
        type: String,
        enum: ['pending', 'assembling', 'completed', 'aborted'],
        default: 'pending',
    },
    expiresAt: {
        type: Date,
        default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
        index: { expires: 0 },
    },
}, { timestamps: true });

module.exports = mongoose.models.UploadSession || mongoose.model('UploadSession', uploadSessionSchema);
