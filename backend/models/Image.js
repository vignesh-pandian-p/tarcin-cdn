const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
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
    assetType: {
        type: String,
        enum: ['image', 'video', 'audio', 'pdf', 'document'],
        default: 'image',
    },
    size: {
        type: Number,
        required: true,
    },
    cdnUrl: {
        type: String,
        required: true,
    },
    folderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
        default: null, // null = root
    },
    isTrashed: {
        type: Boolean,
        default: false,
    },
    trashedAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

imageSchema.index({ userId: 1, folderId: 1, isTrashed: 1, createdAt: -1 });
imageSchema.index({ userId: 1, isTrashed: 1, updatedAt: -1, createdAt: -1 });
imageSchema.index({ isTrashed: 1, trashedAt: 1 });

module.exports = mongoose.model('Image', imageSchema);
