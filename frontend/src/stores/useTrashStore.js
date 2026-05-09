import { create } from 'zustand'
import api from '../api/axios'
import { useAuthStore } from './useAuthStore'
import { useWorkspaceStore } from './useWorkspaceStore'

export const useTrashStore = create((set, get) => ({
    trashedFolders: [],
    trashedImages: [],
    loading: false,
    error: '',

    fetchTrash: async () => {
        set({ loading: true, error: '' })
        try {
            const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
            const { data } = await api.get('/trash', { params: { workspaceId: wId } })
            set({ trashedFolders: data.folders, trashedImages: data.images })
        } catch (err) {
            set({ error: 'Failed to load trash contents' })
            console.error(err)
        } finally {
            set({ loading: false })
        }
    },

    restoreItem: async (id, type) => {
        try {
            await api.post('/trash/restore', { id, type })
            get().fetchTrash()
        } catch (err) {
            console.error('Failed to restore item', err)
            throw err
        }
    },

    permanentDelete: async (id, type) => {
        try {
            await api.delete(`/trash/permanent/${type}/${id}`)
            get().fetchTrash()
            useAuthStore.getState().fetchMe()
        } catch (err) {
            console.error('Failed to permanent delete item', err)
            throw err
        }
    },

    emptyTrash: async () => {
        try {
            const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
            await api.delete('/trash/empty', { params: { workspaceId: wId } })
            get().fetchTrash()
            useAuthStore.getState().fetchMe()
        } catch (err) {
            console.error('Failed to empty trash', err)
            throw err
        }
    }
}))
