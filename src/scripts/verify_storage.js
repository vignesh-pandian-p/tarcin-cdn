require('../config/env').loadEnv();
const mongoose = require('mongoose');
const User = require('../models/User');
const { updateUserUsage } = require('../utils/quotaHelper');

async function verify() {
    try {
        console.log('--- STORAGE QUOTA VERIFICATION ---');
        
        // 1. Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI);
        console.log('1. Connected to MongoDB');

        // 2. Clear existing test user if any
        await User.deleteOne({ username: 'testquotauser' });

        // 3. Create test user
        const testUser = new User({
            username: 'testquotauser',
            email: 'testquota@example.com',
            password: 'password123',
            userId: 'test-user-id-' + Date.now(),
            role: 'user'
        });
        await testUser.save();
        console.log('2. Test user created:', testUser.username);
        console.log('   - Initial usedBytes:', testUser.usedBytes);
        console.log('   - Initial quotaBytes:', testUser.quotaBytes);

        // 4. Test adding usage
        const fileSize = 10 * 1024 * 1024; // 10MB
        await updateUserUsage(testUser.userId, fileSize, 'add');
        
        let updatedUser = await User.findOne({ userId: testUser.userId });
        console.log('3. Added 10MB usage:');
        console.log('   - New usedBytes:', updatedUser.usedBytes);
        if (updatedUser.usedBytes === fileSize) {
            console.log('   ✅ Add operation successful');
        } else {
            console.error('   ❌ Add operation failed');
        }

        // 5. Test subtracting usage
        await updateUserUsage(testUser.userId, 4 * 1024 * 1024, 'subtract'); // Subtract 4MB
        updatedUser = await User.findOne({ userId: testUser.userId });
        console.log('4. Subtracted 4MB usage:');
        console.log('   - New usedBytes:', updatedUser.usedBytes);
        if (updatedUser.usedBytes === (fileSize - 4 * 1024 * 1024)) {
            console.log('   ✅ Subtract operation successful');
        } else {
            console.error('   ❌ Subtract operation failed');
        }

        // 6. Test preventing negative usage
        await updateUserUsage(testUser.userId, 100 * 1024 * 1024, 'subtract'); // Subtract more than exists
        updatedUser = await User.findOne({ userId: testUser.userId });
        console.log('5. Subtracted 100MB (limit test):');
        console.log('   - New usedBytes:', updatedUser.usedBytes);
        if (updatedUser.usedBytes === 0) {
            console.log('   ✅ Negative value protection successful');
        } else {
            console.error('   ❌ Negative value protection failed');
        }

        // 7. Cleanup
        await User.deleteOne({ userId: testUser.userId });
        console.log('6. Test user deleted');
        
        console.log('--- VERIFICATION COMPLETE ---');
        process.exit(0);
    } catch (err) {
        console.error('Verification failed:', err);
        process.exit(1);
    }
}

verify();
