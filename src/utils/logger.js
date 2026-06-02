const Log = require('../models/Log');

async function logAction(user, action, details = '', req = null) {
    try {
        if (!user || !user.userId) return; // Prevent crashing if user object is incomplete
        
        const username = user.username || 'Unknown';
        
        const log = new Log({
            username: username,
            userId: user.userId,
            action: action,
            details: details
        });
        
        await log.save();
        
        if (req && req.app) {
            const io = req.app.get('io');
            if (io) {
                io.emit('LOG_ADDED', log);
            }
        }
    } catch (err) {
        console.error('Failed to write activity log:', err);
    }
}

module.exports = {
    logAction
};
