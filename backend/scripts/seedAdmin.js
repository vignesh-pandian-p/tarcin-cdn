/**
 * Seed Script — creates the first admin user
 * Usage: npm run seed
 * Only creates the admin if no admin account exists yet.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const User = require('../models/User');

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@imagecdn.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to MongoDB');

        // Check if admin already exists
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

        // Create uploads directory for admin
        const uploadDir = path.join(__dirname, '..', 'uploads', userId);
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        console.log('🎉 Admin account created!');
        console.log(`   Username : ${ADMIN_USERNAME}`);
        console.log(`   Email    : ${ADMIN_EMAIL}`);
        console.log(`   Password : ${ADMIN_PASSWORD}`);
        console.log('\nYou can now log in at http://localhost:5173/login');
    } catch (err) {
        console.error('❌ Seed error:', err.message);
    } finally {
        await mongoose.disconnect();
    }
})();
