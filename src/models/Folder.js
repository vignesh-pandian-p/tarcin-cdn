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
        default: null,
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
    driveFolderId: {
        type: String,
        default: null,
    },
}, { timestamps: true });

folderSchema.index({ userId: 1, parentId: 1, isTrashed: 1, name: 1 });
folderSchema.index({ workspaceId: 1, parentId: 1, isTrashed: 1, name: 1 });

module.exports = mongoose.models.Folder || mongoose.model('Folder', folderSchema);