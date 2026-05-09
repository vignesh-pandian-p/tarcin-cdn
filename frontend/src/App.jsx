import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute.jsx'
import { Toaster } from 'react-hot-toast'
import LoginView from './views/LoginView.jsx'
import TwoFactorSetup from './views/TwoFactorSetup.jsx'
import TwoFactorLogin from './views/TwoFactorLogin.jsx'
import DashboardView from './views/DashboardView.jsx'
import AdminView from './views/AdminView.jsx'
import TrashView from './views/TrashView.jsx'
import ConfirmModal from './components/ConfirmModal.jsx'

function App() {
    return (
        <BrowserRouter>
            <Toaster position="top-right" reverseOrder={false} />
            <ConfirmModal />
            <Routes>
                {/* Redirect root to dashboard */}
                <Route path="/" element={<Navigate to="/dashboard" replace />} />

                {/* Guest-only routes */}
                <Route element={<ProtectedRoute requiresGuest />}>
                    <Route path="/login" element={<LoginView />} />
                    <Route path="/login/2fa-setup" element={<TwoFactorSetup />} />
                    <Route path="/login/2fa" element={<TwoFactorLogin />} />
                </Route>

                {/* Auth-required routes */}
                <Route element={<ProtectedRoute requiresAuth />}>
                    <Route path="/dashboard/*" element={<DashboardView />} />
                    <Route path="/trash" element={<TrashView />} />
                    
                    {/* Admin-only route */}
                    <Route element={<ProtectedRoute requiresAdmin />}>
                        <Route path="/admin" element={<AdminView />} />
                    </Route>
                </Route>

                {/* Catch-all redirect */}
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
        </BrowserRouter>
    )
}

export default App
