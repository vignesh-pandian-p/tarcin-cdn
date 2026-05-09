import axios from 'axios'
import { useAuthStore } from '../stores/useAuthStore'
import { API_BASE_URL } from '../config/env'

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
})

// Request interceptor — attach token
api.interceptors.request.use((config) => {
    const { token } = useAuthStore.getState()
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// Response interceptor — handle 401
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Only redirect on 401 if it's NOT a login attempt
        const isLoginAttempt = error.config?.url?.includes('/auth/login');

        if (error.response?.status === 401 && !isLoginAttempt) {
            const { logout } = useAuthStore.getState()
            logout()
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

export default api
