const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('../config/env').loadEnv();

const User = require('../models/User');
const Asset = require('../models/Asset');

async function syncStorage() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('🔄 Connected to MongoDB');

        const users = await User.find({});
        console.log('\n--- Synchronizing User Quotas ---');
        
        for (const user of users) {
            console.log(`Processing User: ${user.username} (${user.userId})`);
            
            // Calculate actual size from Assets in DB (including trashed items)
            const assets = await Asset.find({ userId: user.userId });
            const actualTotalSize = assets.reduce((sum, asset) => sum + (asset.size || 0), 0);
            
            const oldUsed = user.usedBytes;
            user.usedBytes = actualTotalSize;
            await user.save();
            
            console.log(`  ✅ Synced: ${oldUsed} B -> ${actualTotalSize} B`);
        }

        console.log('\n--- Identifying Orphan Files on Disk ---');
        const uploadsDir = path.join(__dirname, '..', 'uploads');
        if (fs.existsSync(uploadsDir)) {
            const userDirs = fs.readdirSync(uploadsDir);
            for (const userId of userDirs) {
                const userPath = path.join(uploadsDir, userId);
                if (!fs.statSync(userPath).isDirectory()) continue;

                // Check if user exists in DB
                const userExists = await User.findOne({ userId });
                if (!userExists) {
                    console.log(`⚠️  Orphan Directory found (No user in DB): ${userId}`);
                    continue;
                }

                // Check for orphan files in valid user directory
                const files = fs.readdirSync(userPath);
                for (const filename of files) {
                    const assetExists = await Asset.findOne({ userId, filename });
                    if (!assetExists) {
                        console.log(`  🚩 Orphan File found: ${userId}/${filename}`);
                    }
                }
            }
        }

        console.log('\n🎉 Synchronization complete!');
        await mongoose.disconnect();
    } catch (err) {
        console.error('❌ Error during sync:', err);
        process.exit(1);
    }
}

syncStorage();
