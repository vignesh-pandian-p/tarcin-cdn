import { create } from 'zustand'
import api from '../api/axios'
import { useAuthStore } from './useAuthStore'
import { useWorkspaceStore } from './useWorkspaceStore'
import { compareNaturalValues } from '../utils/naturalSort'

export const useExplorerStore = create((set, get) => ({
    // Current location
    currentFolderId: null, // null = root
    breadcrumb: [], // [{ _id, name }, ...]

    
    folders: [],
    images: [],
    loading: false,
    error: '',
    activeRequestId: 0,
    selectedIds: [],

    setSelectedIds: (ids) => set({ selectedIds: ids }),
    clearSelectedIds: () => set({ selectedIds: [] }),
    toggleSelectedId: (id) => set((state) => {
        if (state.selectedIds.includes(id)) {
            return { selectedIds: state.selectedIds.filter(i => i !== id) };
        } else {
            return { selectedIds: [...state.selectedIds, id] };
        }
    }),
    
    allFolders: [],

    isEmpty: () => get().folders.length === 0 && get().images.length === 0,

    
    navigateTo: async (folderId, folderName) => {
        const { breadcrumb } = get()
        let newBreadcrumb = []
        if (!folderId) {
            set({ currentFolderId: null, breadcrumb: [] })
            
            if (typeof window !== 'undefined') {
                localStorage.removeItem('tarcin_current_folder')
                localStorage.removeItem('tarcin_breadcrumb')
            }
        } else {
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
            
            if (typeof window !== 'undefined') {
                localStorage.setItem('tarcin_current_folder', folderId)
                localStorage.setItem('tarcin_breadcrumb', JSON.stringify(newBreadcrumb))
            }
        }
        await get().fetchContents()
        return newBreadcrumb
    },

    resolvePath: async (segments) => {
        const cleanSegments = segments.map(s => s.trim()).filter(Boolean)
        if (cleanSegments.length === 0) {
            set({ currentFolderId: null, breadcrumb: [] })
            
            if (typeof window !== 'undefined') {
                localStorage.removeItem('tarcin_current_folder')
                localStorage.removeItem('tarcin_breadcrumb')
            }
            await get().fetchContents()
            return []
        }

        const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
        let parentId = null
        const breadcrumb = []

        for (const segment of cleanSegments) {
            const { data } = await api.get('/folders', { params: { parentId: parentId || 'null', workspaceId: wId } })
            const folder = data.folders.find(f => f.name === segment)
            if (!folder) {
                throw new Error(`Folder not found: ${segment}`)
            }
            breadcrumb.push({ _id: folder._id, name: folder.name })
            parentId = folder._id
        }

        set({ currentFolderId: parentId, breadcrumb })
        // BUG FIX: SSR safety check for localStorage
        if (typeof window !== 'undefined') {
            localStorage.setItem('tarcin_current_folder', parentId)
            localStorage.setItem('tarcin_breadcrumb', JSON.stringify(breadcrumb))
        }
        await get().fetchContents()
        return breadcrumb
    },

    fetchContents: async (searchOptions = '') => {
        const requestId = get().activeRequestId + 1
        set({ loading: true, error: '', activeRequestId: requestId })
        try {
            const fid = get().currentFolderId
            const wId = useWorkspaceStore.getState().currentWorkspace?._id || 'null'
            const params = { workspaceId: wId }
            
            let isAdvanced = false;
            if (typeof searchOptions === 'string') {
                if (searchOptions.trim()) {
                    params.search = searchOptions.trim()
                    isAdvanced = true;
                }
            } else if (typeof searchOptions === 'object' && searchOptions !== null) {
                if (searchOptions.query?.trim()) params.search = searchOptions.query.trim();
                if (searchOptions.type && searchOptions.type !== 'Any') params.type = searchOptions.type;
                if (searchOptions.location && searchOptions.location !== 'Anywhere') params.location = searchOptions.location;
                if (searchOptions.dateModified && searchOptions.dateModified !== 'Any time') params.dateModified = searchOptions.dateModified;
                if (searchOptions.contentQuery?.trim()) params.contentQuery = searchOptions.contentQuery.trim();
                if (searchOptions.favouriteIds) params.favouriteIds = searchOptions.favouriteIds;
                if (searchOptions.recent) params.recent = 'true';

                if (params.search || params.type || params.location || params.dateModified || params.contentQuery || params.recent) {
                    isAdvanced = true;
                }
            }

            if (!isAdvanced) {
                params.parentId = fid || 'null'
                params.folderId = fid || 'null'
            }
            
            const [fRes, iRes] = await Promise.all([
                api.get('/folders', { params }),
                api.get('/images', { params }),
            ])
            if (get().activeRequestId !== requestId) return
            set({ folders: fRes.data.folders || [], images: iRes.data.images || [], loading: false })
        } catch (err) {
            if (get().activeRequestId === requestId) {
                set({ error: 'Failed to load contents', loading: false })
            }
            console.error(err)
        } finally {
            if (get().activeRequestId === requestId) {
                set({ loading: false })
            }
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
    uploadImage: async (file, onProgress, options = {}) => {
        const targetFolderId = options.folderId !== undefined ? options.folderId : get().currentFolderId
        const wId = useWorkspaceStore.getState().currentWorkspace?._id || null
        const CHUNK_THRESHOLD_BYTES = 15 * 1024 * 1024

        // Route files > 15 MB through resumable chunked upload with per-chunk retries
        if (file.size > CHUNK_THRESHOLD_BYTES) {
            const { data: initData } = await api.post('/uploads/init', {
                originalName: file.name,
                mimeType: file.type || 'application/octet-stream',
                totalSize: file.size,
                folderId: targetFolderId || null,
                workspaceId: wId || null,
            }, { signal: options.signal })

            const { uploadId, chunkSize, totalChunks } = initData
            let uploadedBytes = 0

            try {
                for (let idx = 0; idx < totalChunks; idx++) {
                    if (options.signal?.aborted) {
                        throw new DOMException('Aborted', 'AbortError')
                    }
                    const start = idx * chunkSize
                    const end = Math.min(file.size, start + chunkSize)
                    const blob = file.slice(start, end)

                    let attempts = 0
                    while (true) {
                        try {
                            await api.put(`/uploads/${uploadId}/chunk?index=${idx}`, blob, {
                                headers: { 'Content-Type': 'application/octet-stream' },
                                signal: options.signal,
                                onUploadProgress: (evt) => {
                                    if (onProgress && file.size > 0) {
                                        const currentLoaded = uploadedBytes + (evt.loaded || 0)
                                        onProgress(Math.min(99, Math.round((currentLoaded * 100) / file.size)))
                                    }
                                },
                            })
                            uploadedBytes += blob.size
                            if (onProgress) {
                                onProgress(Math.min(99, Math.round((uploadedBytes * 100) / file.size)))
                            }
                            break
                        } catch (chunkErr) {
                            if (chunkErr?.name === 'CanceledError' || chunkErr?.name === 'AbortError' || attempts >= 2) {
                                throw chunkErr
                            }
                            attempts++
                            await new Promise(r => setTimeout(r, 400 * attempts))
                        }
                    }
                }

                const { data: completeData } = await api.post(`/uploads/${uploadId}/complete`, {}, { signal: options.signal })
                if (onProgress) onProgress(100)
                if (!options.skipQuotaRefresh) {
                    useAuthStore.getState().fetchMe()
                }
                return completeData.image
            } catch (err) {
                api.delete(`/uploads/${uploadId}`).catch(() => {})
                throw err
            }
        }

        const formData = new FormData()
        formData.append('asset', file) 
        if (targetFolderId) {
            formData.append('folderId', targetFolderId)
        }
        
        if (wId) {
            formData.append('workspaceId', wId)
        }

        const headers = {
            'Content-Type': 'multipart/form-data',
            'X-File-Size': String(file.size),
            'X-Original-Name': encodeURIComponent(file.name),
            'X-Folder-Id': targetFolderId || 'null',
            'X-Workspace-Id': wId || 'null',
        }

        const { data } = await api.post('/images/upload', formData, {
            headers,
            signal: options.signal,
            onUploadProgress: (progressEvent) => {
                if (onProgress && progressEvent.total) {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total)
                    onProgress(percentCompleted)
                }
            }
        })
        if (!options.skipQuotaRefresh) {
            useAuthStore.getState().fetchMe()
        }
        return data.image
    },

    renameImage: async (imageId, originalName) => {
        const { data } = await api.patch(`/images/${imageId}`, { originalName })
        set(state => ({
            images: state.images.map(i => i._id === imageId ? { ...i, ...data.image } : i)
        }))
    },

    replaceImage: async (imageId, file, originalName, onProgress) => {
        const formData = new FormData()
        formData.append('asset', file)
        if (typeof originalName === 'string' && originalName.trim()) {
            formData.append('originalName', originalName.trim())
        }

        const { data } = await api.put(`/images/${imageId}/replace`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
                if (onProgress && progressEvent.total) {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total)
                    onProgress(percentCompleted)
                }
            }
        })
        set(state => ({
            images: state.images.map(i => i._id === imageId ? { ...i, ...data.image } : i)
        }))
        useAuthStore.getState().fetchMe()
        return data.image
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
    },

    handleSocketEvent: (event, payload) => {
        const { currentFolderId } = get()
        
        switch(event) {
            case 'ASSET_CREATED': {
                const currentId = get().currentFolderId
                const payloadFolderId = payload.folderId ? String(payload.folderId) : null
                const currentIdStr = currentId ? String(currentId) : null
                if (payloadFolderId === currentIdStr) {
                    set(state => {
                        if (state.images.find(i => i._id === payload._id)) return state;
                        return { images: [payload, ...state.images] }
                    });
                }
                break;
            }
            case 'ASSET_UPDATED': {
                const currentId = get().currentFolderId;
                const payloadFolderId = payload.folderId ? String(payload.folderId) : null;
                const currentIdStr = currentId ? String(currentId) : null;
                set(state => {
                    const existing = state.images.find(i => i._id === payload._id);
                    const existingFolderId = existing?.folderId ? String(existing.folderId) : null;
                    if (payloadFolderId === currentIdStr) {
                        if (existing) {
                            return { images: state.images.map(i => i._id === payload._id ? payload : i) };
                        }
                        return { images: [payload, ...state.images] };
                    } else if (existing && existingFolderId === payloadFolderId) {
                        return { images: state.images.map(i => i._id === payload._id ? payload : i) };
                    } else {
                        return { images: state.images.filter(i => i._id !== payload._id) };
                    }
                });
                break;
            }
            case 'ASSET_DELETED':
                set(state => ({
                    images: state.images.filter(i => i._id !== payload)
                }));
                break;
            case 'FOLDER_CREATED': {
                const currentId = get().currentFolderId
                const payloadParentId = payload.parentId ? String(payload.parentId) : null
                const currentIdStr = currentId ? String(currentId) : null
                if (payloadParentId === currentIdStr) {
                    set(state => {
                        if (state.folders.find(f => f._id === payload._id)) return state;
                        const newFolders = [...state.folders, payload].sort((a, b) => compareNaturalValues(a.name, b.name));
                        return { folders: newFolders }
                    });
                }
                get().fetchAllFolders();
                break;
            }
            case 'FOLDER_UPDATED': {
                const currentId = get().currentFolderId;
                const payloadParentId = payload.parentId ? String(payload.parentId) : null;
                const currentIdStr = currentId ? String(currentId) : null;
                set(state => {
                    if (payloadParentId === currentIdStr) {
                        if (state.folders.find(f => f._id === payload._id)) {
                            return { folders: state.folders.map(f => f._id === payload._id ? payload : f).sort((a, b) => compareNaturalValues(a.name, b.name)) };
                        }
                        return { folders: [...state.folders, payload].sort((a, b) => compareNaturalValues(a.name, b.name)) };
                    } else {
                        return { folders: state.folders.filter(f => f._id !== payload._id) };
                    }
                });
                get().fetchAllFolders();
                break;
            }
            case 'FOLDER_DELETED':
                set(state => ({
                    folders: state.folders.filter(f => f._id !== payload)
                }));
                get().fetchAllFolders();
                break;
        }
    }
}))
