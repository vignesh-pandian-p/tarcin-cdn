import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'

export const ProtectedRoute = ({ requiresAuth, requiresGuest, requiresAdmin }) => {
    const { isLoggedIn, isAdmin } = useAuthStore()

    if (requiresAuth && !isLoggedIn) {
        return <Navigate to="/login" replace />
    }

    if (requiresGuest && isLoggedIn) {
        return <Navigate to="/dashboard" replace />
    }

    if (requiresAdmin && !isAdmin) {
        return <Navigate to="/dashboard" replace />
    }

    return <Outlet />
}
