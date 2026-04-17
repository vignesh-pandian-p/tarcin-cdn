import { create } from 'zustand'

export const useAuthStore = create((set, get) => ({
    token: localStorage.getItem('cdn_token') || null,
    user: JSON.parse(localStorage.getItem('cdn_user') || 'null'),

    isLoggedIn: !!(localStorage.getItem('cdn_token') || null),
    isAdmin: JSON.parse(localStorage.getItem('cdn_user') || 'null')?.role === 'admin',

    tempToken: null,
    pendingUser: null,

    setAuth: (tokenValue, userData) => {
        localStorage.setItem('cdn_token', tokenValue)
        localStorage.setItem('cdn_user', JSON.stringify(userData))
        set({ 
            token: tokenValue, 
            user: userData, 
            isLoggedIn: true, 
            isAdmin: userData?.role === 'admin',
            tempToken: null,
            pendingUser: null
        })
    },

    setPendingAuth: (tempToken, user) => {
        set({ tempToken, pendingUser: user })
    },

    clearPendingAuth: () => {
        set({ tempToken: null, pendingUser: null })
    },

    fetchMe: async () => {
        const token = get().token
        if (!token) return
        try {
            const { default: api } = await import('../api/axios')
            const res = await api.get('/auth/me')
            get().setAuth(token, res.data.user)
        } catch (err) {
            console.error('Failed to sync profile', err)
        }
    },

    logout: () => {
        localStorage.removeItem('cdn_token')
        localStorage.removeItem('cdn_user')
        set({ 
            token: null, 
            user: null, 
            isLoggedIn: false, 
            isAdmin: false 
        })
    }
}))
