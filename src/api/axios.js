import axios from 'axios'

// 1. We removed the old config/env import and use Next.js native env vars directly
const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL, 
    timeout: 30000,
})

api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        // 2. DOUBLE CHECK THIS: Is your token definitely saved as 'cdn_token'? 
        // If your auth store saves it as 'token', change this string!
        const token = localStorage.getItem('cdn_token') 
        
        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }
    }
    return config
})

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Clear stale token and redirect to login only if a token was present and we are not already on login page
            if (typeof window !== 'undefined') {
                const isLoginPage = window.location.pathname.startsWith('/login')
                const hasToken = !!localStorage.getItem('cdn_token')
                if (!isLoginPage && hasToken) {
                    localStorage.removeItem('cdn_token')
                    localStorage.removeItem('cdn_user')
                    window.location.href = '/login'
                }
            }
        }
        return Promise.reject(error)
    }
)

export default api;