import { create } from 'zustand'
import api from '../api/axios'
import { useAuthStore } from './useAuthStore'
import { useWorkspaceStore } from './useWorkspaceStore'

export const useExplorerStore = create((set, get) => ({
    // Current location
    currentFolderId: null, // null = root
    breadcrumb: [], // [{ _id, name }, ...]

    // Contents of current location
    folders: [],
    images: [],
    loading: false,
    error: '',

    // All user folders for sidebar tree
    allFolders: [],

    isEmpty: () => get().folders.length === 0 && get().images.length === 0,

    // Build breadcrumb from folder chain
    navigateTo: async (folderId, folderName) => {
        const { breadcrumb } = get()
        if (!folderId) {
            set({ currentFolderId: null, breadcrumb: [] })
            localStorage.removeItem('tarcin_current_folder')
            localStorage.removeItem('tarcin_breadcrumb')
        } else {
            let newBreadcrumb = []
            const idx = breadcrumb.findIndex(b => b._id === folderId)
            if (idx !== -1) {
                newBreadcrumb = breadcrumb.slice(0, idx + 1)
            } else {
                newBreadcrumb = [...breadcrumb, { _id: folderId, name: folderName }]
            }
            set({ 
                breadcrumb: newBreadcrumb,
                currentFolderId: folderId
            })
            localStorage.setItem('tarcin_current_folder', folderId)
            localStorage.setItem('tarcin_breadcrumb', JSON.stringify(newBreadcrumb))
        }
        await get().fetchContents()
    },

    fetchContents: async () => {
        set({ loading: true, error: '' })
        try {
            const fid = get().currentFolderId
            const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
            const [fRes, iRes] = await Promise.all([
                api.get('/folders', { params: { parentId: fid || 'null', workspaceId: wId } }),
                api.get('/images', { params: { folderId: fid || 'null', workspaceId: wId } }),
            ])
            set({ folders: fRes.data.folders, images: iRes.data.images })
        } catch (err) {
            set({ error: 'Failed to load contents' })
            console.error(err)
        } finally {
            set({ loading: false })
        }
    },

    fetchAllFolders: async () => {
        try {
            const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
            const res = await api.get('/folders', { params: { parentId: 'null', workspaceId: wId } })
            set({ allFolders: res.data.folders })
        } catch (err) {
            console.error('Failed to fetch folder tree', err)
        }
    },

    // Folder actions
    createFolder: async (name, parentId) => {
        const wId = useWorkspaceStore.getState().currentWorkspace?._id || null
        const { data } = await api.post('/folders', { name, parentId: parentId || null, workspaceId: wId })
        set(state => ({ 
            folders: [data.folder, ...state.folders]
        }))
        await get().fetchAllFolders()
        return data.folder
    },

    renameFolder: async (folderId, name) => {
        const { data } = await api.patch(`/folders/${folderId}`, { name })
        set(state => ({
            folders: state.folders.map(f => f._id === folderId ? data.folder : f)
        }))
        await get().fetchAllFolders()
    },

    deleteFolder: async (folderId) => {
        await api.delete(`/folders/${folderId}`)
        set(state => ({
            folders: state.folders.filter(f => f._id !== folderId)
        }))
        await get().fetchAllFolders()
        useAuthStore.getState().fetchMe()
    },

    // Asset actions
    uploadImage: async (file, onProgress) => {
        const { currentFolderId } = get()
        const formData = new FormData()
        formData.append('asset', file) 
        if (currentFolderId) {
            formData.append('folderId', currentFolderId)
        }
        
        const wId = useWorkspaceStore.getState().currentWorkspace?._id || null
        if (wId) {
            formData.append('workspaceId', wId)
        }

        const { data } = await api.post('/images/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
                if (onProgress) {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total)
                    onProgress(percentCompleted)
                }
            }
        })
        set(state => ({
            images: [data.image, ...state.images]
        }))
        useAuthStore.getState().fetchMe()
        return data.image
    },

    renameImage: async (imageId, originalName) => {
        const { data } = await api.patch(`/images/${imageId}`, { originalName })
        set(state => ({
            images: state.images.map(i => i._id === imageId ? { ...i, ...data.image } : i)
        }))
    },

    moveImage: async (imageId, targetFolderId) => {
        await api.patch(`/images/${imageId}/move`, { folderId: targetFolderId || null })
        set(state => ({
            images: state.images.filter(i => i._id !== imageId)
        }))
    },

    deleteImage: async (imageId) => {
        await api.delete(`/images/${imageId}`)
        set(state => ({
            images: state.images.filter(i => i._id !== imageId)
        }))
        useAuthStore.getState().fetchMe()
    }
}))
