import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
    {
        path: '/',
        redirect: '/dashboard',
    },
    {
        path: '/login',
        name: 'Login',
        component: () => import('../views/LoginView.vue'),
        meta: { requiresGuest: true },
    },
    {
        path: '/dashboard/:folderId?',
        name: 'Dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: { requiresAuth: true },
    },
    {
        path: '/trash',
        name: 'Trash',
        component: () => import('../views/TrashView.vue'),
        meta: { requiresAuth: true },
    },
    {
        path: '/view/:id',
        name: 'ViewAsset',
        component: () => import('../views/ViewAssetView.vue'),
    },
    {
        path: '/admin',
        name: 'Admin',
        component: () => import('../views/AdminView.vue'),
        meta: { requiresAuth: true, requiresAdmin: true },
    },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
})

export function isSafeRedirect(target) {
    return (
        typeof target === 'string' &&
        target.startsWith('/') &&
        !target.startsWith('//') &&
        !target.startsWith('/\\') &&
        !/[\r\n\u0000]/.test(target)
    )
}

router.beforeEach((to) => {
    const authStore = useAuthStore()

    if (to.meta.requiresAuth && !authStore.isLoggedIn) {
        return {
            path: '/login',
            query: to.fullPath && to.fullPath !== '/dashboard' ? { redirect: to.fullPath } : undefined,
        }
    }
    if (to.meta.requiresGuest && authStore.isLoggedIn) {
        const redirectTarget = to.query?.redirect
        return isSafeRedirect(redirectTarget) ? redirectTarget : '/dashboard'
    }
    if (to.meta.requiresAdmin && !authStore.isAdmin) {
        return '/dashboard'
    }
})

export default router
