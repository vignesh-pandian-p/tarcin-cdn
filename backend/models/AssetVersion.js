const mongoose = require('mongoose');

const assetVersionSchema = new mongoose.Schema({
    assetId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Image',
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
    note: {
        type: String,
        default: '',
    },
}, { timestamps: true });

assetVersionSchema.index({ assetId: 1, versionNumber: -1 });

module.exports = mongoose.model('AssetVersion', assetVersionSchema);
