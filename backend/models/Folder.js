const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    parentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
        default: null, // null = root level
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
        default: null,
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

// Compound index for fast folder listing per user in a given parent
folderSchema.index({ userId: 1, parentId: 1 });

module.exports = mongoose.model('Folder', folderSchema);
