const mongoose = require('mongoose');

const webhookSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true,
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
        default: null,
        index: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80,
    },
    url: {
        type: String,
        required: true,
        trim: true,
    },
    secretEnc: {
        type: String,
        required: true,
    },
    secretPrefix: {
        type: String,
        default: '',
    },
    events: {
        type: [String],
        enum: ['asset.uploaded', 'asset.replaced', 'asset.deleted', 'asset.view_milestone'],
        default: ['asset.uploaded', 'asset.replaced'],
    },
    active: {
        type: Boolean,
        default: true,
    },
    lastDeliveryAt: {
        type: Date,
        default: null,
    },
    lastStatus: {
        type: Number,
        default: null,
    },
    lastError: {
        type: String,
        default: null,
    },
}, { timestamps: true });

webhookSchema.methods.toSafeObject = function toSafeObject() {
    return {
        _id: this._id,
        userId: this.userId,
        workspaceId: this.workspaceId,
        name: this.name,
        url: this.url,
        secretPrefix: this.secretPrefix,
        events: this.events,
        active: this.active,
        lastDeliveryAt: this.lastDeliveryAt,
        lastStatus: this.lastStatus,
        lastError: this.lastError,
        createdAt: this.createdAt,
    };
};

module.exports = mongoose.models.Webhook || mongoose.model('Webhook', webhookSchema);
