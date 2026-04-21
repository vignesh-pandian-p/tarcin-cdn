const trimTrailingSlash = (value) => value.replace(/\/+$/, '')

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

export const API_BASE_URL = trimTrailingSlash(rawApiBaseUrl)
export const SOCKET_URL = trimTrailingSlash(
    import.meta.env.VITE_SOCKET_URL || API_BASE_URL.replace(/\/api$/, '')
)
