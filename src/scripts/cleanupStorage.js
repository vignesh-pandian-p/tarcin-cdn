const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('../config/env').loadEnv();

const User = require('../models/User');
const Asset = require('../models/Asset');

async function cleanupStorage() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('🔄 Connected to MongoDB');

        const uploadsDir = path.join(__dirname, '..', 'uploads');
        if (!fs.existsSync(uploadsDir)) {
            console.log('ℹ️ No uploads directory found.');
            await mongoose.disconnect();
            return;
        }

        console.log('\n--- Cleaning Up Orphan Files and Folders ---');
        
        const userDirs = fs.readdirSync(uploadsDir);
        for (const userId of userDirs) {
            const userPath = path.join(uploadsDir, userId);
            if (!fs.statSync(userPath).isDirectory()) continue;

            // Check if user exists in DB
            const userExists = await User.findOne({ userId });
            if (!userExists) {
                console.log(`🗑️  Deleting orphan directory (No user in DB): ${userId}`);
                fs.rmSync(userPath, { recursive: true, force: true });
                continue;
            }

            // Check for orphan files in valid user directory
            const files = fs.readdirSync(userPath);
            for (const filename of files) {
                const assetExists = await Asset.findOne({ userId, filename });
                if (!assetExists) {
                    const filePath = path.join(userPath, filename);
                    console.log(`  🗑️  Deleting orphan file: ${userId}/${filename}`);
                    fs.unlinkSync(filePath);
                }
            }
        }

        console.log('\n✨ Cleanup complete!');
        await mongoose.disconnect();
    } catch (err) {
        console.error('❌ Error during cleanup:', err);
        process.exit(1);
    }
}

cleanupStorage();
