const express = require('express');
const authMiddleware = require('../middleware/auth');
const Notification = require('../models/Notification');
const User = require('../models/User');

const router = express.Router();

// Helper to enrich notifications with usernames
async function enrichNotifications(notifications) {
    if (!notifications || notifications.length === 0) return [];
    
    const userIds = new Set();
    notifications.forEach(n => {
        if (n.userId) userIds.add(n.userId);
        if (n.metadata?.user) userIds.add(n.metadata.user);
        if (n.metadata?.addedBy) userIds.add(n.metadata.addedBy);
    });

    const users = await User.find({ userId: { $in: Array.from(userIds) } }, 'userId username');
    const userMap = {};
    users.forEach(u => {
        userMap[u.userId] = u.username;
    });

    return notifications.map(n => {
        const obj = n.toObject ? n.toObject() : n;
        // Enrich metadata fields
        if (obj.metadata) {
            if (obj.metadata.user && userMap[obj.metadata.user]) {
                obj.metadata.user = userMap[obj.metadata.user];
            }
            if (obj.metadata.addedBy && userMap[obj.metadata.addedBy]) {
                obj.metadata.addedBy = userMap[obj.metadata.addedBy];
            }
        }
        // Enrich message and title if they contain userIds
        Object.keys(userMap).forEach(uid => {
            const username = userMap[uid];
            if (obj.message && obj.message.includes(uid)) {
                obj.message = obj.message.replaceAll(uid, username);
            }
            if (obj.title && obj.title.includes(uid)) {
                obj.title = obj.title.replaceAll(uid, username);
            }
        });
        return obj;
    });
}

// Get all notifications for the current user
router.get('/', authMiddleware, async (req, res) => {
    try {
        const notifications = await Notification.find({ 
            userId: req.user.userId, 
            deleted: false 
        }).sort({ createdAt: -1 }).limit(100);
        
        const enriched = await enrichNotifications(notifications);
        res.json({ notifications: enriched });
    } catch (error) {
        console.error('Fetch Notifications Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Mark all as read (supports both /read and /read-all)
router.patch('/read', authMiddleware, async (req, res) => {
    try {
        await Notification.updateMany(
            { userId: req.user.userId, read: false, deleted: false },
            { $set: { read: true } }
        );
        res.json({ message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Mark All Read Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

router.patch('/read-all', authMiddleware, async (req, res) => {
    try {
        await Notification.updateMany(
            { userId: req.user.userId, read: false, deleted: false },
            { $set: { read: true } }
        );
        res.json({ message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Mark All Read Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Mark specific notification as read
router.patch('/:id/read', authMiddleware, async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.userId },
            { $set: { read: true } },
            { returnDocument: 'after' }
        );
        if (!notification) return res.status(404).json({ message: 'Not found' });
        res.json({ notification });
    } catch (error) {
        console.error('Mark Read Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Soft delete notification
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.userId },
            { $set: { deleted: true } },
            { returnDocument: 'after' }
        );
        if (!notification) return res.status(404).json({ message: 'Not found' });
        res.json({ message: 'Notification deleted' });
    } catch (error) {
        console.error('Delete Notification Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

module.exports = router;
