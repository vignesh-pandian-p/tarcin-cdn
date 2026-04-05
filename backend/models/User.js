const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    password: {
        type: String,
        required: true,
    },
    userId: {
        type: String,
        required: true,
        unique: true,
    },
    role: {
        type: String,
        enum: ['admin', 'user'],
        default: 'user',
    },
    usedBytes: {
        type: Number,
        default: 0,
        min: 0,
    },
    quotaBytes: {
        type: Number,
        default: 500 * 1024 * 1024, // 500MB
    },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
