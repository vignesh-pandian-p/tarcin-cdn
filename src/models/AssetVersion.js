const mongoose = require('mongoose');

const assetVersionSchema = new mongoose.Schema({
    assetId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Asset',
        required: true,
        index: true,
    },
    userId: {
        type: String,
        required: true,
        index: true,
    },
    versionNumber: {
        type: Number,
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
    storageProvider: {
        type: String,
        enum: ['gridfs', 's3', 'gdrive'],
        default: 'gridfs',
    },
    storageKey: {
        type: String,
        required: true,
    },
    storageMeta: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
    },
    checksum: {
        type: String,
        default: null,
    },
    replacedBy: {
        type: String,
        default: null,
    },
    note: {
        type: String,
        default: '',
    },
}, { timestamps: true });

assetVersionSchema.index({ assetId: 1, versionNumber: -1 });

module.exports = mongoose.models.AssetVersion || mongoose.model('AssetVersion', assetVersionSchema);
