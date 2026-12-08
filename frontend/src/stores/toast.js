import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToastStore = defineStore('toast', () => {
    const toasts = ref([])
    let nextId = 1

    function show(message, type = 'info', duration = 3200) {
        const id = nextId++
        toasts.value.push({ id, message, type })
        if (duration > 0) {
            setTimeout(() => dismiss(id), duration)
        }
        return id
    }

    function dismiss(id) {
        toasts.value = toasts.value.filter((t) => t.id !== id)
    }

    const success = (message, duration) => show(message, 'success', duration)
    const error = (message, duration = 4500) => show(message, 'error', duration)
    const info = (message, duration) => show(message, 'info', duration)

    return { toasts, show, dismiss, success, error, info }
})
