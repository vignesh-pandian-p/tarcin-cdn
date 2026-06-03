const express = require('express');
const authMiddleware = require('../middleware/auth');
const workspaceAuth = require('../middleware/workspaceAuth');
const Workspace = require('../models/Workspace');
const User = require('../models/User');
const Asset = require('../models/Asset');
const Folder = require('../models/Folder');
const Notification = require('../models/Notification');
const { logAction } = require('../utils/logger');
const { deleteGridFSFile } = require('../utils/gridfsHelper');
const cacheMiddleware = require('../middleware/cacheMiddleware');
const { invalidateCached } = require('../utils/redisCache');

const router = express.Router();

async function notifyUsers(userIds, type, title, message, metadata, io) {
    if (!userIds || userIds.length === 0) return;
    const uniqueIds = [...new Set(userIds)];
    const notifications = await Promise.all(uniqueIds.map(userId => 
        Notification.create({ userId, type, title, message, metadata })
    ));
    if (io) {
        notifications.forEach(n => {
            io.to(n.userId).emit('NOTIFICATION_ADDED', n);
        });
    }
}

// Helper function to populate member's user details
async function populateWorkspaceMembers(workspace) {
    const wsObject = workspace.toObject ? workspace.toObject() : workspace;
    const enhancedMembers = await Promise.all(wsObject.members.map(async (m) => {
        const user = await User.findOne({ userId: m.userId });
        return {
            ...m,
            user: user ? { username: user.username, email: user.email } : null
        };
    }));
    wsObject.members = enhancedMembers;
    return wsObject;
}

// Get all workspaces for the current user
router.get('/', authMiddleware, cacheMiddleware(900, (req) => `cache:workspaces:usr:${req.user.userId}`), async (req, res) => {
    try {
        const workspaces = await Workspace.find({ 'members.userId': req.user.userId });
        const populated = await Promise.all(workspaces.map(ws => populateWorkspaceMembers(ws)));
        res.json({ workspaces: populated });
    } catch (error) {
        console.error('Fetch Workspaces Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Get workspace details (requires being a member, which workspaceAuth handles if we just pass 'Viewer')
router.get('/:id', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const workspace = await Workspace.findById(req.params.id);
        const wsObject = await populateWorkspaceMembers(workspace);
        res.json({ workspace: wsObject });
    } catch (error) {
        console.error('Fetch Workspace Details Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Create Workspace
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name } = req.body;
        if (!name || !name.trim()) return res.status(400).json({ message: 'Workspace name required' });
        
        const trimmedName = name.trim();
        const existingWorkspace = await Workspace.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
        if (existingWorkspace) return res.status(400).json({ message: 'Workspace name already exists' });

        const workspace = new Workspace({
            name: trimmedName,
            createdBy: req.user.userId,
            members: [{ userId: req.user.userId, role: 'Owner' }]
        });
        
        await workspace.save();
        const wsObject = await populateWorkspaceMembers(workspace);
        
        await logAction(req.user, 'Workspace Created', `Created workspace: ${wsObject.name}`, req);
        await invalidateCached(`cache:workspaces:usr:${req.user.userId}`);
        
        res.status(201).json({ message: 'Workspace created', workspace: wsObject });

        // Real-time notify the creator (for multi-tab sync)
        const io = req.app.get('io');
        io.to(req.user.userId).emit('WORKSPACE_ADDED', wsObject);
        await notifyUsers([req.user.userId], 'WORKSPACE_CREATED', 'Workspace created', `New workspace "${wsObject.name}" has been created`, { workspaceId: wsObject._id, workspaceName: wsObject.name, addedBy: req.user.username || req.user.userId }, io);
    } catch (error) {
        console.error('Create Workspace Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Invite member
router.post('/:id/invite', authMiddleware, workspaceAuth('Admin'), async (req, res) => {
    try {
        const { email, role } = req.body;
        if (!email) return res.status(400).json({ message: 'Email required' });

        const userToInvite = await User.findOne({ email: email.toLowerCase() });
        if (!userToInvite) return res.status(404).json({ message: 'User not found' });

        const workspace = await Workspace.findById(req.params.id);
        const existingMember = workspace.members.find(m => m.userId === userToInvite.userId);
        
        if (existingMember) return res.status(400).json({ message: 'User is already a member' });

        workspace.members.push({ userId: userToInvite.userId, role: role || 'Member' });
        await workspace.save();
        const wsObject = await populateWorkspaceMembers(workspace);
        res.json({ message: 'User invited successfully', workspace: wsObject });

        const io = req.app.get('io');
        // Notify the invited user specifically (their personal room)
        io.to(userToInvite.userId).emit('WORKSPACE_ADDED', wsObject);
        // Also notify existing members in the workspace room
        io.to(workspace._id.toString()).emit('WORKSPACE_UPDATED', wsObject);
        
        const allMemberIds = wsObject.members.map(m => m.userId);
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await notifyUsers(allMemberIds, 'MEMBER_ADDED', 'User added to workspace', `${userToInvite.username || userToInvite.userId} (@${userToInvite.username || userToInvite.userId}) was added to "${wsObject.name}" workspace`, { workspaceId: wsObject._id, workspaceName: wsObject.name, user: userToInvite.username || userToInvite.userId, addedBy: req.user.username || req.user.userId, role: role || 'Member' }, io);
    } catch (error) {
        console.error('Invite Member Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Update member role
router.patch('/:id/member/:userId', authMiddleware, workspaceAuth('Admin'), async (req, res) => {
    try {
        const { role } = req.body;
        const targetUserId = req.params.userId;
        const workspaceUrlId = req.params.id;

        if (!role) return res.status(400).json({ message: 'Role required' });

        const workspace = await Workspace.findById(workspaceUrlId);
        
        // Security check: only Owner can set/change other Owners
        if (role === 'Owner' && req.memberRole !== 'Owner') {
            return res.status(403).json({ message: 'Only Owners can grant Owner role' });
        }

        const memberIndex = workspace.members.findIndex(m => m.userId === targetUserId);
        if (memberIndex === -1) return res.status(404).json({ message: 'Member not found' });

        // Security check: cannot downgrade owner if you are not owner
        if (workspace.members[memberIndex].role === 'Owner' && req.memberRole !== 'Owner') {
            return res.status(403).json({ message: 'Cannot modify Owner role' });
        }

        workspace.members[memberIndex].role = role;
        await workspace.save();
        const wsObject = await populateWorkspaceMembers(workspace);
        res.json({ message: 'Role updated successfully', workspace: wsObject });

        const io = req.app.get('io');
        io.to(workspaceUrlId).emit('WORKSPACE_UPDATED', wsObject);
        // Specific event for the affected user to refresh their permissions
        io.to(targetUserId).emit('WORKSPACE_UPDATED', wsObject);
        
        const targetUser = await User.findOne({ userId: targetUserId });
        const targetUsername = targetUser ? targetUser.username : targetUserId;

        const allMemberIds = wsObject.members.map(m => m.userId);
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await notifyUsers(allMemberIds, 'ROLE_UPDATED', 'Workspace role updated', `Role for ${targetUsername} was updated to ${role} in "${wsObject.name}" workspace`, { workspaceId: wsObject._id, workspaceName: wsObject.name, user: targetUsername, addedBy: req.user.username || req.user.userId }, io);
    } catch (error) {
        console.error('Update Role Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// Remove member
router.delete('/:id/member/:userId', authMiddleware, workspaceAuth('Admin'), async (req, res) => {
    try {
        const targetUserId = req.params.userId;
        const workspaceUrlId = req.params.id;

        const workspace = await Workspace.findById(workspaceUrlId);
        
        const member = workspace.members.find(m => m.userId === targetUserId);
        if (!member) return res.status(404).json({ message: 'Member not found' });

        // Security limits
        if (member.role === 'Owner' && req.memberRole !== 'Owner') {
            return res.status(403).json({ message: 'Admins cannot remove Owners' });
        }

        // Prevent removing the last owner
        const ownerCount = workspace.members.filter(m => m.role === 'Owner').length;
        if (member.role === 'Owner' && ownerCount <= 1) {
            return res.status(403).json({ message: 'Cannot remove the last Owner' });
        }

        workspace.members = workspace.members.filter(m => m.userId !== targetUserId);
        await workspace.save();

        res.json({ message: 'Member removed successfully' });

        const io = req.app.get('io');
        // Notify the removed member
        io.to(targetUserId).emit('WORKSPACE_REMOVED', workspaceUrlId);
        // Sync for other members
        const wsObject = await populateWorkspaceMembers(workspace);
        io.to(workspaceUrlId).emit('WORKSPACE_UPDATED', wsObject);
        
        const targetUser = await User.findOne({ userId: targetUserId });
        const targetUsername = targetUser ? targetUser.username : targetUserId;

        const allMemberIds = wsObject.members.map(m => m.userId);
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        allMemberIds.push(targetUserId);
        await notifyUsers(allMemberIds, 'MEMBER_REMOVED', 'User removed from workspace', `${targetUsername} (@${targetUsername}) was removed from "${wsObject.name}" workspace`, { workspaceId: wsObject._id, workspaceName: wsObject.name, user: targetUsername, addedBy: req.user.username || req.user.userId }, io);
    } catch (error) {
        console.error('Remove Member Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// ── Rename Workspace (Admin / Owner) ─────────────────────────────────────────
router.patch('/:id', authMiddleware, workspaceAuth('Admin'), async (req, res) => {
    try {
        const { name } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Workspace name is required' });
        }

        const trimmedName = name.trim();
        const existingWorkspace = await Workspace.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
        if (existingWorkspace && existingWorkspace._id.toString() !== req.params.id) {
            return res.status(400).json({ message: 'Workspace name already exists' });
        }

        const workspace = req.workspaceContext; // injected by workspaceAuth
        workspace.name = trimmedName;
        await workspace.save();

        const wsObject = await populateWorkspaceMembers(workspace);
        
        await logAction(req.user, 'Workspace Renamed', `Renamed workspace to: ${wsObject.name}`, req);
        
        res.json({ message: 'Workspace renamed successfully', workspace: wsObject });

        const io = req.app.get('io');
        io.to(req.params.id).emit('WORKSPACE_UPDATED', wsObject);
        
        const allMemberIds = wsObject.members.map(m => m.userId);
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await notifyUsers(allMemberIds, 'WORKSPACE_RENAMED', 'Workspace renamed', `Workspace was renamed to "${wsObject.name}"`, { workspaceId: wsObject._id, workspaceName: wsObject.name, addedBy: req.user.username || req.user.userId }, io);
    } catch (error) {
        console.error('Rename Workspace Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// ── Leave Workspace (any member, Viewer+) ─────────────────────────────────────
router.post('/:id/leave', authMiddleware, workspaceAuth('Viewer'), async (req, res) => {
    try {
        const workspace = req.workspaceContext;
        const myUserId = req.user.userId;

        const myMember = workspace.members.find(m => m.userId === myUserId);
        if (!myMember) {
            return res.status(403).json({ message: 'You are not a member of this workspace' });
        }

        // Guardrail: last Owner cannot leave
        if (myMember.role === 'Owner') {
            const ownerCount = workspace.members.filter(m => m.role === 'Owner').length;
            if (ownerCount <= 1) {
                return res.status(403).json({
                    message: 'You are the last Owner. Transfer ownership or delete the workspace before leaving.'
                });
            }
        }

        workspace.members = workspace.members.filter(m => m.userId !== myUserId);
        await workspace.save();

        res.json({ message: 'You have left the workspace' });

        const io = req.app.get('io');
        // Notify others
        const wsObject = await populateWorkspaceMembers(workspace);
        io.to(req.params.id).emit('WORKSPACE_UPDATED', wsObject);
        // Notify self (to clear state) - optional but helpful if multiple tabs
        io.to(myUserId).emit('WORKSPACE_REMOVED', req.params.id);
        
        const allMemberIds = wsObject.members.map(m => m.userId);
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        await invalidateCached(allMemberIds.map(id => `cache:workspaces:usr:${id}`));
        allMemberIds.push(myUserId);
        await notifyUsers(allMemberIds, 'MEMBER_REMOVED', 'User left workspace', `${req.user.username || myUserId} (@${req.user.username || myUserId}) left "${wsObject.name}" workspace`, { workspaceId: wsObject._id, workspaceName: wsObject.name, user: req.user.username || myUserId }, io);
    } catch (error) {
        console.error('Leave Workspace Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

// ── Delete Workspace (Owner only, full cascade) ───────────────────────────────
router.delete('/:id', authMiddleware, workspaceAuth('Owner'), async (req, res) => {
    try {
        const workspace = req.workspaceContext;
        const workspaceId = workspace._id;

        // 1. Find all assets that belong to this workspace
        const assets = await Asset.find({ workspaceId });

        // 2. For each asset: remove from disk and subtract from uploader's quota
        const quotaDeltas = {}; // { userId: bytesToSubtract }
        for (const asset of assets) {
            // Accumulate quota delta per uploader
            if (!quotaDeltas[asset.userId]) quotaDeltas[asset.userId] = 0;
            quotaDeltas[asset.userId] += asset.size;

            // Remove from GridFS
            await deleteGridFSFile(asset.filename);
        }

        // 3. Subtract freed quota from each uploader
        for (const [userId, bytes] of Object.entries(quotaDeltas)) {
            await User.updateOne(
                { userId },
                { $inc: { usedBytes: -bytes } }
            );
        }

        // 4. Bulk-delete all Asset and Folder documents for this workspace
        await Asset.deleteMany({ workspaceId });
        await Folder.deleteMany({ workspaceId });

        // 5. Delete the Workspace document itself
        const memberUserIds = workspace.members.map(m => m.userId);
        await invalidateCached(memberUserIds.map(id => `cache:workspaces:usr:${id}`));
        const wsName = workspace.name;
        await Workspace.findByIdAndDelete(workspaceId);
        
        await logAction(req.user, 'Workspace Deleted', `Deleted workspace: ${wsName}`, req);

        res.json({ message: 'Workspace and all associated resources deleted successfully' });

        const io = req.app.get('io');
        memberUserIds.forEach(uid => {
            io.to(uid).emit('WORKSPACE_DELETED', workspaceId.toString());
        });
        io.to(workspaceId.toString()).emit('WORKSPACE_DELETED', workspaceId.toString());
        
        await notifyUsers(memberUserIds, 'WORKSPACE_DELETED', 'Workspace deleted', `Workspace "${workspace.name}" was deleted by ${req.user.username || req.user.userId}`, { workspaceId: workspace._id, workspaceName: workspace.name, addedBy: req.user.username || req.user.userId }, io);
    } catch (error) {
        console.error('Delete Workspace Error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

module.exports = router;
