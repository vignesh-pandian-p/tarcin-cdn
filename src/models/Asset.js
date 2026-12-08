const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true,
    },
    filename: {
        type: String,
        required: true,
    },
    originalName: {
        type: String,
        required: true,
    },
    mimeType: {
        type: String,
        required: true,
    },
    size: {
        type: Number,
        required: true,
    },
    type: {
        type: String,
        enum: ['image', 'video', 'audio', 'document', 'binary', 'code'],
        required: true,
    },
    cdnUrl: {
        type: String,
        required: true,
    },
    storageProvider: {
        type: String,
        enum: ['gridfs', 's3', 'gdrive'],
        default: 'gridfs',
    },
    storageKey: {
        type: String,
        default: null,
    },
    storageMeta: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
    },
    checksum: {
        type: String,
        default: null,
    },
    thumbnailKey: {
        type: String,
        default: null,
    },
    searchText: {
        type: String,
        default: null,
    },
    folderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
        default: null,
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
        default: null,
    },
    views: {
        type: Number,
        default: 0,
    },
    isTrashed: {
        type: Boolean,
        default: false,
    },
    trashedAt: {
        type: Date,
        default: null,
    },
    lastAccessedAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

assetSchema.index({ userId: 1, folderId: 1, isTrashed: 1, createdAt: -1 });
assetSchema.index({ workspaceId: 1, folderId: 1, isTrashed: 1, createdAt: -1 });
assetSchema.index({ userId: 1, lastAccessedAt: -1 });
assetSchema.index({ storageProvider: 1, storageKey: 1 });
assetSchema.index({ isTrashed: 1, trashedAt: 1 });

module.exports = mongoose.models.Asset || mongoose.model('Asset', assetSchema);