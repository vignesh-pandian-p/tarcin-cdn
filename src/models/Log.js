const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
    },
    userId: {
        type: String,
        required: true,
        index: true,
    },
    action: {
        type: String,
        required: true,
        index: true,
    },
    details: {
        type: String,
    },
    timestamp: {
        type: Date,
        default: Date.now,
    }
});

logSchema.index({ timestamp: -1 });

module.exports = mongoose.models.Log || mongoose.model('Log', logSchema);
