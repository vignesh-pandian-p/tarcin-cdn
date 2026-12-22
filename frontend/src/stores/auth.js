import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api/axios'

function readStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('cdn_user') || 'null')
    } catch {
        localStorage.removeItem('cdn_user')
        return null
    }
}

export const useAuthStore = defineStore('auth', () => {
    const token = ref(localStorage.getItem('cdn_token') || null)
    const user = ref(readStoredUser())

    const isLoggedIn = computed(() => !!token.value)
    const isAdmin = computed(() => user.value?.role === 'admin')

    function setAuth(tokenValue, userData) {
        token.value = tokenValue
        user.value = userData
        localStorage.setItem('cdn_token', tokenValue)
        localStorage.setItem('cdn_user', JSON.stringify(userData))
    }

    function updateQuota(quota) {
        if (!quota || !user.value) return
        user.value = {
            ...user.value,
            ...(quota.usedBytes !== undefined ? { usedBytes: quota.usedBytes } : {}),
            ...(quota.quotaBytes !== undefined ? { quotaBytes: quota.quotaBytes } : {}),
        }
        localStorage.setItem('cdn_user', JSON.stringify(user.value))
    }

    async function refreshProfile() {
        if (!token.value) return
        try {
            const { data } = await api.get('/auth/me')
            if (data?.user) {
                user.value = data.user
                localStorage.setItem('cdn_user', JSON.stringify(data.user))
            }
        } catch {
            // Handled by axios 401 interceptor if token expired
        }
    }

    function logout() {
        token.value = null
        user.value = null
        localStorage.removeItem('cdn_token')
        localStorage.removeItem('cdn_user')
    }

    return { token, user, isLoggedIn, isAdmin, setAuth, updateQuota, refreshProfile, logout }
})
