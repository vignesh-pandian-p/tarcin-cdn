import axios from 'axios'
import { useAuthStore } from '../stores/useAuthStore'

const api = axios.create({
    baseURL: 'http://localhost:5000/api',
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
        if (error.response?.status === 401) {
            const { logout } = useAuthStore.getState()
            logout()
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

export default api
