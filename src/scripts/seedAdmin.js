// scripts/seedAdmin.js
require('dotenv').config({ path: '.env.local' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@imagecdn.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';

// We define a minimal schema right here in the script so we don't 
// crash Node.js trying to import Next.js ES6 modules!
const userSchema = new mongoose.Schema({
    username: { type: String, required: true },
    email: { type: String, required: true },
    password: { type: String, required: true },
    userId: { type: String, required: true },
    role: { type: String, default: 'user' },
});
const User = mongoose.models.User || mongoose.model('User', userSchema);

(async () => {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing from .env.local!");
        }

        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        const existing = await User.findOne({ role: 'admin' });
        if (existing) {
            console.log(`ℹ️  Admin already exists: ${existing.email}`);
            await mongoose.disconnect();
            return;
        }

        const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
        const userId = uuidv4();

        const admin = new User({
            username: ADMIN_USERNAME,
            email: ADMIN_EMAIL,
            password: hashedPassword,
            userId,
            role: 'admin',
        });

        await admin.save();

        // Safely create uploads directory using process.cwd()
        const uploadDir = path.join(process.cwd(), 'uploads', userId);
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        console.log('🎉 Admin account created!');
        console.log(`   Username : ${ADMIN_USERNAME}`);
        console.log(`   Email    : ${ADMIN_EMAIL}`);
        console.log(`   Password : ${ADMIN_PASSWORD}`);
        console.log('\nYou can now log in at http://localhost:3000/login');
    } catch (err) {
        console.error('❌ Seed error:', err.message);
    } finally {
        await mongoose.disconnect();
    }
})();