import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api/axios'
import { useAuthStore } from './auth'

export const useExplorerStore = defineStore('explorer', () => {
    // Current location
    const currentFolderId = ref(null) // null = root
    const breadcrumb = ref([]) // [{ _id, name }, ...]
    const viewSection = ref('files') // 'files' | 'recent'
    const sidebarCollapsed = ref(localStorage.getItem('cdn_sidebar_collapsed') === 'true')

    function toggleSidebarCollapsed() {
        sidebarCollapsed.value = !sidebarCollapsed.value
        localStorage.setItem('cdn_sidebar_collapsed', String(sidebarCollapsed.value))
    }

    // Contents of current location
    const folders = ref([])
    const images = ref([])
    const loading = ref(false)
    const error = ref('')

    // All user folders for sidebar tree & move picker
    const allFolders = ref([])
    const foldersLoaded = ref(false)

    const isEmpty = computed(() => folders.value.length === 0 && images.value.length === 0)
    const hasFolder = (folderId) => allFolders.value.some((f) => String(f._id) === String(folderId))

    // Build flattened, depth-ordered folder tree for sidebar and move modal
    const flattenedFolders = computed(() => {
        const byParent = new Map()
        for (const f of allFolders.value) {
            const key = f.parentId ? String(f.parentId) : 'root'
            if (!byParent.has(key)) byParent.set(key, [])
            byParent.get(key).push(f)
        }

        const result = []
        const visited = new Set()

        function walk(parentKey, depth, parentPath) {
            const children = byParent.get(parentKey) || []
            for (const folder of children) {
                const id = String(folder._id)
                if (visited.has(id)) continue
                visited.add(id)
                const pathLabel = parentPath ? `${parentPath} / ${folder.name}` : folder.name
                const hasChildren = (byParent.get(id) || []).length > 0
                result.push({ ...folder, depth, pathLabel, hasChildren })
                walk(id, depth + 1, pathLabel)
            }
        }

        walk('root', 0, '')
        return result
    })

    function buildBreadcrumb(folderId, fallbackName) {
        if (!folderId) return []
        const byId = new Map(allFolders.value.map((f) => [String(f._id), f]))
        const chain = []
        const seen = new Set()
        let cursor = byId.get(String(folderId))

        while (cursor && !seen.has(String(cursor._id))) {
            seen.add(String(cursor._id))
            chain.unshift({ _id: cursor._id, name: cursor.name })
            cursor = cursor.parentId ? byId.get(String(cursor.parentId)) : null
        }

        if (chain.length === 0 && fallbackName) {
            return [{ _id: folderId, name: fallbackName }]
        }
        return chain
    }

    // Navigate to root (null) or any folder (including deep tree jumps)
    async function navigateTo(folderId, folderName) {
        viewSection.value = 'files'
        if (!folderId) {
            currentFolderId.value = null
            breadcrumb.value = []
        } else {
            currentFolderId.value = folderId
            breadcrumb.value = buildBreadcrumb(folderId, folderName)
        }
        await fetchContents()
    }

    async function fetchRecent() {
        viewSection.value = 'recent'
        currentFolderId.value = null
        breadcrumb.value = []
        loading.value = true
        error.value = ''
        try {
            const res = await api.get('/images', { params: { recent: 'true' } })
            folders.value = []
            images.value = res.data.images || []
        } catch (err) {
            error.value = 'Failed to load recent files'
            console.error(err)
        } finally {
            loading.value = false
        }
    }

    async function fetchContents() {
        loading.value = true
        error.value = ''
        try {
            const fid = currentFolderId.value
            const [fRes, iRes] = await Promise.all([
                api.get('/folders', { params: { parentId: fid || 'null' } }),
                api.get('/images', { params: { folderId: fid || 'null' } }),
            ])
            folders.value = fRes.data.folders
            images.value = iRes.data.images
        } catch (err) {
            error.value = 'Failed to load contents'
            console.error(err)
        } finally {
            loading.value = false
        }
    }

    async function fetchAllFolders() {
        try {
            const res = await api.get('/folders/tree')
            allFolders.value = res.data.folders
            foldersLoaded.value = true
            if (currentFolderId.value) {
                breadcrumb.value = buildBreadcrumb(currentFolderId.value)
            }
        } catch (err) {
            console.error('Failed to fetch folder tree', err)
        }
    }

    // Folder actions
    async function createFolder(name, parentId) {
        const { data } = await api.post('/folders', { name, parentId: parentId || null })
        folders.value.unshift(data.folder)
        await fetchAllFolders()
        return data.folder
    }

    async function renameFolder(folderId, name) {
        const { data } = await api.patch(`/folders/${folderId}`, { name })
        const idx = folders.value.findIndex(f => f._id === folderId)
        if (idx !== -1) folders.value[idx] = data.folder
        await fetchAllFolders()
    }

    async function deleteFolder(folderId) {
        const { data } = await api.delete(`/folders/${folderId}`)
        folders.value = folders.value.filter(f => f._id !== folderId)
        if (data?.quota) useAuthStore().updateQuota(data.quota)
        await fetchAllFolders()
    }

    // Image actions
    async function uploadImage(file, onProgress) {
        const formData = new FormData()
        formData.append('image', file)
        if (currentFolderId.value) {
            formData.append('folderId', currentFolderId.value)
        }
        const { data } = await api.post('/images/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (evt) => {
                if (onProgress && evt.total) {
                    onProgress(Math.round((evt.loaded * 100) / evt.total))
                }
            },
        })
        images.value.unshift(data.image)
        if (data?.quota) useAuthStore().updateQuota(data.quota)
        return data.image
    }

    async function renameImage(imageId, originalName) {
        const { data } = await api.patch(`/images/${imageId}`, { originalName })
        const idx = images.value.findIndex(i => i._id === imageId)
        if (idx !== -1) images.value[idx] = { ...images.value[idx], ...data.image }
    }

    async function replaceImage(imageId, file, keepOriginalName = true) {
        const formData = new FormData()
        formData.append('image', file)
        formData.append('keepOriginalName', String(keepOriginalName))
        const { data } = await api.put(`/images/${imageId}/replace`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        const idx = images.value.findIndex(i => i._id === imageId)
        if (idx !== -1) images.value[idx] = { ...images.value[idx], ...data.image }
        if (data?.quota) useAuthStore().updateQuota(data.quota)
        return data.image
    }

    async function moveImage(imageId, targetFolderId) {
        const normalizedTarget = targetFolderId || null
        await api.patch(`/images/${imageId}/move`, { folderId: normalizedTarget })
        if (normalizedTarget !== (currentFolderId.value || null)) {
            images.value = images.value.filter(i => i._id !== imageId)
        }
    }

    async function deleteImage(imageId) {
        const { data } = await api.delete(`/images/${imageId}`)
        images.value = images.value.filter(i => i._id !== imageId)
        if (data?.quota) useAuthStore().updateQuota(data.quota)
    }

    async function bulkMoveImages(imageIds, targetFolderId) {
        const normalizedTarget = targetFolderId || null
        const results = await Promise.allSettled(
            imageIds.map((id) => api.patch(`/images/${id}/move`, { folderId: normalizedTarget }))
        )
        const succeeded = new Set()
        results.forEach((r, idx) => {
            if (r.status === 'fulfilled') succeeded.add(imageIds[idx])
        })
        if (normalizedTarget !== (currentFolderId.value || null)) {
            images.value = images.value.filter((i) => !succeeded.has(i._id))
        }
        return { moved: succeeded.size, failed: imageIds.length - succeeded.size }
    }

    async function bulkDeleteImages(imageIds) {
        const results = await Promise.allSettled(
            imageIds.map((id) => api.delete(`/images/${id}`))
        )
        const succeeded = new Set()
        results.forEach((r, idx) => {
            if (r.status === 'fulfilled') succeeded.add(imageIds[idx])
        })
        images.value = images.value.filter((i) => !succeeded.has(i._id))
        const lastFulfilled = [...results].reverse().find((r) => r.status === 'fulfilled' && r.value?.data?.quota)
        if (lastFulfilled) useAuthStore().updateQuota(lastFulfilled.value.data.quota)
        return { deleted: succeeded.size, failed: imageIds.length - succeeded.size }
    }

    return {
        currentFolderId, breadcrumb, viewSection, sidebarCollapsed, toggleSidebarCollapsed,
        folders, images, loading, error, allFolders, foldersLoaded, flattenedFolders, isEmpty,
        hasFolder, navigateTo, fetchContents, fetchRecent, fetchAllFolders,
        createFolder, renameFolder, deleteFolder,
        uploadImage, renameImage, replaceImage, moveImage, deleteImage,
        bulkMoveImages, bulkDeleteImages,
    }
})
