const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        unique: true,
    },
    createdBy: {
        type: String,
        required: true,
        index: true,
    },
    members: [{
        userId: {
            type: String,
            required: true,
        },
        role: {
            type: String,
            enum: ['Owner', 'Admin', 'Member', 'Viewer'],
            default: 'Member',
        }
    }],
    storageProvider: {
        type: String,
        enum: ['gridfs', 's3', 'gdrive'],
        default: 'gridfs',
    },
    gdriveRootFolderId: {
        type: String,
        default: null,
    },
}, { timestamps: true });

workspaceSchema.index({ 'members.userId': 1 });

module.exports = mongoose.models.Workspace || mongoose.model('Workspace', workspaceSchema);