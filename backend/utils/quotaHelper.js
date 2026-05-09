const User = require('../models/User');

async function updateUserUsage(userId, size, operation) {
    if (size <= 0) return;
    
    if (operation === 'add') {
        await User.findOneAndUpdate({ userId }, { $inc: { usedBytes: size } });
    } else if (operation === 'subtract') {
        const updatedUser = await User.findOneAndUpdate(
            { userId }, 
            { $inc: { usedBytes: -size } },
            { new: true }
        );
        
        if (updatedUser && updatedUser.usedBytes < 0) {
            await User.findOneAndUpdate({ userId }, { $set: { usedBytes: 0 } });
        }
    }
}

module.exports = { updateUserUsage };
