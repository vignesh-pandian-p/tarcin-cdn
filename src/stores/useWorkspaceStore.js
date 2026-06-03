import { create } from 'zustand'
import api from '../api/axios'

export const useWorkspaceStore = create((set, get) => ({
    workspaces: [],
    currentWorkspace: null,
    loading: false,

    fetchWorkspaces: async () => {
        set({ loading: true })
        try {
            const { data } = await api.get('/workspaces')
            set({ workspaces: data.workspaces })
        } catch (err) {
            console.error('Failed to fetch workspaces', err)
        } finally {
            set({ loading: false })
        }
    },

    setCurrentWorkspace: (workspace) => {
        set({ currentWorkspace: workspace })
        
        if (typeof window !== 'undefined') {
            if (workspace) {
                localStorage.setItem('tarcin_current_workspace', JSON.stringify(workspace))
            } else {
                localStorage.removeItem('tarcin_current_workspace')
            }
        }
    },

    createWorkspace: async (name) => {
        const { data } = await api.post('/workspaces', { name })
        // NOTE: Do NOT manually push to workspaces here.
        // The WORKSPACE_ADDED socket event fires immediately after creation
        // and adds it via handleSocketEvent (which has a dedup guard).
        // Adding it here too causes the workspace to appear twice.
        return data.workspace
    },


    inviteUser: async (workspaceId, email, role) => {
        const { data } = await api.post(`/workspaces/${workspaceId}/invite`, { email, role })
        
        if (get().currentWorkspace?._id === workspaceId) {
            set({ currentWorkspace: data.workspace })
        }
        return data.workspace
    },

    removeUser: async (workspaceId, userId) => {
        await api.delete(`/workspaces/${workspaceId}/member/${userId}`)
        
        const { data } = await api.get(`/workspaces/${workspaceId}`)
        if (get().currentWorkspace?._id === workspaceId) {
            set({ currentWorkspace: data.workspace })
        }
    },
    
    updateUserRole: async (workspaceId, userId, role) => {
        const { data } = await api.patch(`/workspaces/${workspaceId}/member/${userId}`, { role })
        if (get().currentWorkspace?._id === workspaceId) {
            set({ currentWorkspace: data.workspace })
        }
    },

    fetchWorkspaceDetails: async (workspaceId) => {
        const { data } = await api.get(`/workspaces/${workspaceId}`)
        set({ currentWorkspace: data.workspace })
        return data.workspace
    },

    renameWorkspace: async (id, name) => {
        const { data } = await api.patch(`/workspaces/${id}`, { name })
        set(state => ({
            workspaces: state.workspaces.map(ws => ws._id === id ? data.workspace : ws),
            currentWorkspace: state.currentWorkspace?._id === id ? data.workspace : state.currentWorkspace,
        }))
        return data.workspace
    },

    leaveWorkspace: async (id) => {
        await api.post(`/workspaces/${id}/leave`)
        if (get().currentWorkspace?._id === id) {
            get().setCurrentWorkspace(null)
        }
        set(state => ({
            workspaces: state.workspaces.filter(ws => ws._id !== id),
        }))
    },

    deleteWorkspace: async (id) => {
        await api.delete(`/workspaces/${id}`)
        if (get().currentWorkspace?._id === id) {
            get().setCurrentWorkspace(null)
        }
        set(state => ({
            workspaces: state.workspaces.filter(ws => ws._id !== id),
        }))
    },

    handleSocketEvent: (event, payload) => {
        const { workspaces, currentWorkspace } = get()
        
        switch (event) {
            case 'WORKSPACE_ADDED':
               
                if (!workspaces.find(ws => ws._id === payload._id)) {
                    set({ workspaces: [...workspaces, payload] })
                }
                break
            
            case 'WORKSPACE_UPDATED':
                set({
                    workspaces: workspaces.map(ws => ws._id === payload._id ? payload : ws),
                    currentWorkspace: currentWorkspace?._id === payload._id ? payload : currentWorkspace
                })
                break
            
            case 'WORKSPACE_DELETED':
            case 'WORKSPACE_REMOVED':
                set({
                    workspaces: workspaces.filter(ws => ws._id !== payload),
                    currentWorkspace: currentWorkspace?._id === payload ? null : currentWorkspace
                })
                break
            
            default:
                break
        }
    }
}))