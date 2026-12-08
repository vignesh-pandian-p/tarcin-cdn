import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api/axios'

export const useExplorerStore = defineStore('explorer', () => {
    // Current location
    const currentFolderId = ref(null) // null = root
    const breadcrumb = ref([]) // [{ _id, name }, ...]

    // Contents of current location
    const folders = ref([])
    const images = ref([])
    const loading = ref(false)
    const error = ref('')

    // All user folders for sidebar tree
    const allFolders = ref([])

    const isEmpty = computed(() => folders.value.length === 0 && images.value.length === 0)

    // Build breadcrumb from folder chain
    async function navigateTo(folderId, folderName) {
        if (!folderId) {
            // Go to root
            currentFolderId.value = null
            breadcrumb.value = []
        } else {
            // Check if already in breadcrumb (going back)
            const idx = breadcrumb.value.findIndex(b => b._id === folderId)
            if (idx !== -1) {
                // Trim to that point
                breadcrumb.value = breadcrumb.value.slice(0, idx + 1)
            } else {
                breadcrumb.value.push({ _id: folderId, name: folderName })
            }
            currentFolderId.value = folderId
        }
        await fetchContents()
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
            const res = await api.get('/folders', { params: { parentId: 'null' } })
            allFolders.value = res.data.folders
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
        await api.delete(`/folders/${folderId}`)
        folders.value = folders.value.filter(f => f._id !== folderId)
        await fetchAllFolders()
    }

    // Image actions
    async function uploadImage(file) {
        const formData = new FormData()
        formData.append('image', file)
        if (currentFolderId.value) {
            formData.append('folderId', currentFolderId.value)
        }
        const { data } = await api.post('/images/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        images.value.unshift(data.image)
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
        return data.image
    }

    async function moveImage(imageId, targetFolderId) {
        await api.patch(`/images/${imageId}/move`, { folderId: targetFolderId || null })
        images.value = images.value.filter(i => i._id !== imageId)
    }

    async function deleteImage(imageId) {
        await api.delete(`/images/${imageId}`)
        images.value = images.value.filter(i => i._id !== imageId)
    }

    return {
        currentFolderId, breadcrumb, folders, images, loading, error, allFolders, isEmpty,
        navigateTo, fetchContents, fetchAllFolders,
        createFolder, renameFolder, deleteFolder,
        uploadImage, renameImage, replaceImage, moveImage, deleteImage,
    }
})
