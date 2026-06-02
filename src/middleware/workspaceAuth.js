const Workspace = require('../models/Workspace');

const roleHierarchy = {
    'Owner': 4,
    'Admin': 3,
    'Member': 2,
    'Viewer': 1
};

const workspaceAuth = (requiredRole) => {
    return async (req, res, next) => {
        try {
            // Workspace ID can come from different places depending on the route
            const workspaceId = req.params?.workspaceId || req.params?.id || req.body?.workspaceId || req.query?.workspaceId;

            // If we are checking workspace but none provided, we gracefully pass
            // meaning this might be a personal asset flow.
            // Routes that STRICTLY require a workspace should error out if workspaceId isn't there, 
            // but this middleware design lets it be optional if we just want to protect workspace operations seamlessly.
            if (!workspaceId || workspaceId === 'null' || workspaceId === 'undefined') {
                return next();
            }

            const workspace = await Workspace.findById(workspaceId);
            if (!workspace) {
                return res.status(404).json({ message: 'Workspace not found' });
            }

            // Must use req.user which should be set by standard authMiddleware
            const member = workspace.members.find(m => m.userId === req.user.userId);
            
            if (!member) {
                return res.status(403).json({ message: 'Not a member of this workspace' });
            }

            const userRoleWeight = roleHierarchy[member.role] || 0;
            const requiredRoleWeight = roleHierarchy[requiredRole] || 0;

            if (userRoleWeight < requiredRoleWeight) {
                return res.status(403).json({ message: `Insufficient permissions. Requires at least ${requiredRole} role.` });
            }

            // Inject the workspace object into req
            req.workspaceContext = workspace;
            req.memberRole = member.role;
            
            next();
        } catch (error) {
            console.error('Workspace Auth Middleware Error:', error);
            res.status(500).json({ message: 'Server error during workspace validation', error: error.message });
        }
    };
};

module.exports = workspaceAuth;
