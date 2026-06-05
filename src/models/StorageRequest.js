const mongoose = require('mongoose');

const storageRequestSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    currentQuotaMB: { type: Number, required: true },
    requestedQuotaMB: { type: Number, required: true },
    approvedQuotaMB: { type: Number },
    reason: { type: String },
    adminRemarks: { type: String },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    reviewedAt: { type: Date },
    reviewedBy: { type: String } // Admin userId
}, { timestamps: true });

module.exports = mongoose.model('StorageRequest', storageRequestSchema);
