import Workspace from '@/models/Workspace';

const roleHierarchy = { 'Owner': 4, 'Admin': 3, 'Member': 2, 'Viewer': 1 };

export async function verifyWorkspaceAccess(workspaceId, userId, requiredRole = 'Viewer') {
    if (!workspaceId || workspaceId === 'null' || workspaceId === 'undefined') {
        return { authorized: true, workspace: null, memberRole: null };
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
        return { authorized: false, error: 'Workspace not found', status: 404 };
    }

    const member = workspace.members.find(m => m.userId === userId);
    if (!member) {
        return { authorized: false, error: 'Not a member of this workspace', status: 403 };
    }

    if (roleHierarchy[member.role] < roleHierarchy[requiredRole]) {
        return { authorized: false, error: 'Insufficient workspace permissions', status: 403 };
    }

    return { authorized: true, workspace, memberRole: member.role };
}