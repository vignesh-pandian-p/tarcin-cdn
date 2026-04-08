require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const user = await User.findOne({ email: 'admin@imagecdn.local' });
        console.log(`User usedBytes: ${user.usedBytes}`);
        
        const assets = await Asset.find({ userId: user.userId });
        console.log(`Total DB Assets count: ${assets.length}`);
        
        let totalSize = 0;
        let trashedSize = 0;
        let workspaceSize = 0;
        
        assets.forEach(a => {
            totalSize += a.size;
            if (a.trashed) trashedSize += a.size;
            if (a.workspaceId) workspaceSize += a.size;
        });
        
        console.log(`Calculated size from Assets: ${totalSize}`);
        console.log(`Trashed size: ${trashedSize}`);
        console.log(`Workspace size: ${workspaceSize}`);
        console.log(`Personal Active size: ${totalSize - trashedSize - workspaceSize}`);
        
    } catch(err) {
        console.error(err);
    } finally {
        await mongoose.disconnect();
    }
})();
