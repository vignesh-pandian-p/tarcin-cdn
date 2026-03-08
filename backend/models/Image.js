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
}, { timestamps: true });

module.exports = mongoose.model('Image', imageSchema);
