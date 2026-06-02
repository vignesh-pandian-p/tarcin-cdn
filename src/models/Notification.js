const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, required: true }, // e.g., 'WORKSPACE_CREATED', 'MEMBER_ADDED'
    metadata: { type: Object, default: {} }, // e.g., { workspaceId, workspaceName, role, addedBy }
    read: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false }, // For UI-side deletion
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
