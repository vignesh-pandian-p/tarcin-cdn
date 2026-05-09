const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        unique: true,
    },
    createdBy: {
        type: String, // userId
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
}, { timestamps: true });

// Index for getting a user's workspaces
workspaceSchema.index({ 'members.userId': 1 });

module.exports = mongoose.model('Workspace', workspaceSchema);
