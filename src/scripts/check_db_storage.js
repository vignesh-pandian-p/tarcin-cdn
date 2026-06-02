require('../config/env').loadEnv();
const mongoose = require('mongoose');
const User = require('../models/User');
const Asset = require('../models/Asset');

async function check() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const users = await User.find({});
        for (const user of users) {
             const assets = await Asset.find({ userId: user.userId });
             let actualSize = 0;
             let activeSize = 0;
             let trashedSize = 0;
             for (const asset of assets) {
                 actualSize += asset.size || 0;
                 if (asset.isTrashed) {
                     trashedSize += asset.size || 0;
                 } else {
                     activeSize += asset.size || 0;
                 }
             }
             console.log(`User ${user.username} (${user.userId}):`);
             console.log(`  - DB usedBytes: ${user.usedBytes}`);
             console.log(`  - Actual Assets Size: ${actualSize}`);
             console.log(`    - Active: ${activeSize}`);
             console.log(`    - Trashed: ${trashedSize}`);
             
             if (user.usedBytes !== actualSize) {
                 console.log(`  ⚠️ MISMATCH! Fixing...`);
                 user.usedBytes = actualSize;
                 await user.save();
                 console.log(`  ✅ Fixed.`);
             }
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
check();
