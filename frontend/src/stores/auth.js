import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useAuthStore = defineStore('auth', () => {
    const token = ref(localStorage.getItem('cdn_token') || null)
    const user = ref(JSON.parse(localStorage.getItem('cdn_user') || 'null'))

    const isLoggedIn = computed(() => !!token.value)
    const isAdmin = computed(() => user.value?.role === 'admin')

    function setAuth(tokenValue, userData) {
        token.value = tokenValue
        user.value = userData
        localStorage.setItem('cdn_token', tokenValue)
        localStorage.setItem('cdn_user', JSON.stringify(userData))
    }

    function logout() {
        token.value = null
        user.value = null
        localStorage.removeItem('cdn_token')
        localStorage.removeItem('cdn_user')
    }

    return { token, user, isLoggedIn, isAdmin, setAuth, logout }
})
