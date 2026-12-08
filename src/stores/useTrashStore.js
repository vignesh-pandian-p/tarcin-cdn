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
            const wId = useWorkspaceStore.getState().currentWorkspace?._id
            const { data } = await api.get('/trash', { params: wId ? { workspaceId: wId } : {} })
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
            const wId = useWorkspaceStore.getState().currentWorkspace?._id
            await api.delete('/trash/empty', { params: wId ? { workspaceId: wId } : {} })
            get().fetchTrash()
            useAuthStore.getState().fetchMe()
        } catch (err) {
            console.error('Failed to empty trash', err)
            throw err
        }
    },

    bulkRestoreItems: async (items) => {
        try {
            const orderedItems = [...items].sort((a, b) => {
                if (a.type === b.type) return 0
                return a.type === 'folder' ? -1 : 1
            })

            for (const item of orderedItems) {
                await api.post('/trash/restore', { id: item.id, type: item.type })
            }

            await get().fetchTrash()
        } catch (err) {
            console.error('Failed to restore selected items', err)
            throw err
        }
    },

    bulkPermanentDelete: async (items) => {
        try {
            const orderedItems = [...items].sort((a, b) => {
                if (a.type === b.type) return 0
                return a.type === 'image' ? -1 : 1
            })

            for (const item of orderedItems) {
                await api.delete(`/trash/permanent/${item.type}/${item.id}`)
            }

            await get().fetchTrash()
            useAuthStore.getState().fetchMe()
        } catch (err) {
            console.error('Failed to permanently delete selected items', err)
            throw err
        }
    }
}))
