import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api/axios'
import { useAuthStore } from './auth'
import { useExplorerStore } from './explorer'

export const useTrashStore = defineStore('trash', () => {
    const folders = ref([])
    const images = ref([])
    const loading = ref(false)
    const error = ref('')

    const count = computed(() => folders.value.length + images.value.length)
    const isEmpty = computed(() => count.value === 0)

    async function fetchTrash() {
        loading.value = true
        error.value = ''
        try {
            const { data } = await api.get('/trash')
            folders.value = data.folders || []
            images.value = data.images || []
        } catch (err) {
            error.value = err.response?.data?.message || 'Failed to load Trash'
        } finally {
            loading.value = false
        }
    }

    async function restoreImage(imageId) {
        await api.post(`/trash/images/${imageId}/restore`)
        images.value = images.value.filter((i) => i._id !== imageId)
    }

    async function restoreFolder(folderId) {
        await api.post(`/trash/folders/${folderId}/restore`)
        folders.value = folders.value.filter((f) => f._id !== folderId)
        await useExplorerStore().fetchAllFolders()
    }

    async function deleteImageForever(imageId) {
        const { data } = await api.delete(`/trash/images/${imageId}`)
        images.value = images.value.filter((i) => i._id !== imageId)
        if (data?.quota) useAuthStore().updateQuota(data.quota)
    }

    async function deleteFolderForever(folderId) {
        const { data } = await api.delete(`/trash/folders/${folderId}`)
        folders.value = folders.value.filter((f) => f._id !== folderId)
        if (data?.quota) useAuthStore().updateQuota(data.quota)
        await useExplorerStore().fetchAllFolders()
    }

    async function emptyTrash() {
        const { data } = await api.delete('/trash/empty')
        folders.value = []
        images.value = []
        if (data?.quota) useAuthStore().updateQuota(data.quota)
        await useExplorerStore().fetchAllFolders()
    }

    return {
        folders, images, loading, error, count, isEmpty,
        fetchTrash, restoreImage, restoreFolder,
        deleteImageForever, deleteFolderForever, emptyTrash,
    }
})
