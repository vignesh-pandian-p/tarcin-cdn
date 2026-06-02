import { create } from 'zustand'


const getStorageItem = (key) => {
    if (typeof window !== 'undefined') {
        return localStorage.getItem(key);
    }
    return null;
};


const getParsedUser = () => {
    const userStr = getStorageItem('cdn_user');
    return userStr ? JSON.parse(userStr) : null;
};

export const useAuthStore = create((set, get) => ({
    token: getStorageItem('cdn_token'),
    user: getParsedUser(),

    isLoggedIn: !!getStorageItem('cdn_token'),
    isAdmin: getParsedUser()?.role === 'admin',

    // isInitializing: true until the first client-side localStorage check completes.
    // Route guards MUST wait for this to be false before deciding to redirect.
    isInitializing: true,

    tempToken: null,
    pendingUser: null,

    // Call once on mount (client-side only) to hydrate auth state from localStorage.
    // Flips isInitializing to false when done so route guards can safely act.
    initializeAuth: () => {
        if (typeof window === 'undefined') return
        const storedToken = localStorage.getItem('cdn_token')
        const storedUser = (() => {
            const s = localStorage.getItem('cdn_user')
            try { return s ? JSON.parse(s) : null } catch { return null }
        })()
        set({
            token: storedToken,
            user: storedUser,
            isLoggedIn: !!storedToken,
            isAdmin: storedUser?.role === 'admin',
            isInitializing: false,
        })
    },

    setAuth: (tokenValue, userData) => {
        
        if (typeof window !== 'undefined') {
            localStorage.setItem('cdn_token', tokenValue)
            localStorage.setItem('cdn_user', JSON.stringify(userData))
        }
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

    logout: async () => {
        const token = get().token;
        if (token) {
            try {
                const { default: api } = await import('../api/axios')
                await api.post('/auth/logout');
            } catch (err) {
                console.error('Logout API failed', err);
            }
        }
        
        if (typeof window !== 'undefined') {
            localStorage.removeItem('cdn_token')
            localStorage.removeItem('cdn_user')
            localStorage.removeItem('tarcin_current_workspace')
            localStorage.removeItem('tarcin_current_folder')
            localStorage.removeItem('tarcin_breadcrumb')
        }
        set({ 
            token: null, 
            user: null, 
            isLoggedIn: false, 
            isAdmin: false 
        })
        if (typeof window !== 'undefined') {
            window.location.href = '/login'
        }
    }
}))