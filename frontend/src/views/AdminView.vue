<template>
  <div class="admin-app">
    <!-- Top Bar -->
    <header class="fm-topbar">
      <div class="fm-topbar-left">
        <div class="fm-logo">
          <ImageIcon :size="18" /> TarcinCDN
        </div>
        <span class="admin-badge"><Shield :size="12" /> Admin Panel</span>
      </div>
      <div class="fm-topbar-right">
        <button class="admin-back-btn" @click="router.push('/dashboard')">
          <LayoutGrid :size="13" /> Dashboard
        </button>
        <div class="fm-user">
          <div class="fm-avatar">{{ authStore.user?.username?.[0]?.toUpperCase() }}</div>
          <span class="fm-username">{{ authStore.user?.username }}</span>
        </div>
        <button class="btn-logout-top" @click="handleLogout"><LogOut :size="13" /> Sign Out</button>
      </div>
    </header>

    <!-- Body -->
    <div class="admin-body">
      <!-- Stats Bar -->
      <div class="admin-stats">
        <div class="admin-stat-card">
          <Users :size="18" class="admin-stat-icon" />
          <div>
            <div class="admin-stat-value">{{ users.length }}</div>
            <div class="admin-stat-label">Total Users</div>
          </div>
        </div>
        <div class="admin-stat-card">
          <UserCheck :size="18" class="admin-stat-icon admin-stat-icon--green" />
          <div>
            <div class="admin-stat-value">{{ users.filter(u => u.role === 'admin').length }}</div>
            <div class="admin-stat-label">Admins</div>
          </div>
        </div>
        <div class="admin-stat-card">
          <User :size="18" class="admin-stat-icon admin-stat-icon--blue" />
          <div>
            <div class="admin-stat-value">{{ users.filter(u => u.role === 'user').length }}</div>
            <div class="admin-stat-label">Regular Users</div>
          </div>
        </div>
        <div class="admin-stat-card">
          <ImageIcon :size="18" class="admin-stat-icon admin-stat-icon--amber" />
          <div>
            <div class="admin-stat-value">{{ totalImages }}</div>
            <div class="admin-stat-label">Total Images</div>
          </div>
        </div>
        <div class="admin-stat-card">
          <Database :size="18" class="admin-stat-icon admin-stat-icon--blue" />
          <div>
            <div class="admin-stat-value">{{ formatSize(totalStorageBytes) }}</div>
            <div class="admin-stat-label">Total Storage</div>
          </div>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="admin-toolbar">
        <h2 class="admin-title"><Users :size="16" /> User Management</h2>
        <div class="admin-toolbar-actions">
          <div class="fm-search-wrap" style="min-width:210px">
            <Search :size="14" class="fm-search-icon" />
            <input
              v-model="searchQuery"
              type="text"
              class="fm-search-input"
              placeholder="Filter users..."
              aria-label="Filter users by name or email"
            />
            <button v-if="searchQuery" class="fm-search-clear" @click="searchQuery = ''" aria-label="Clear user filter">
              <X :size="13" />
            </button>
          </div>
          <button class="fm-btn fm-btn-primary" @click="openCreateUser">
            <UserPlus :size="14" /> New User
          </button>
        </div>
      </div>

      <!-- User Table -->
      <div class="admin-table-wrap">
        <div v-if="loading" class="admin-loading">
          <Loader2 :size="22" class="spin" /> Loading users...
        </div>
        <div v-else-if="error" class="admin-error"><AlertCircle :size="14" /> {{ error }}</div>
        <table v-else class="fm-table admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Images</th>
              <th>Storage</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="filteredUsers.length === 0">
              <td colspan="7" style="text-align:center; padding:24px; color:var(--text-muted)">
                No matching users found
              </td>
            </tr>
            <tr v-for="u in filteredUsers" :key="u._id" class="fm-table-row">
              <td class="fm-name-cell">
                <div class="admin-avatar-sm">{{ u.username[0].toUpperCase() }}</div>
                <span style="font-weight:600">{{ u.username }}</span>
                <span v-if="u._id === authStore.user?._id" class="admin-you-badge">you</span>
              </td>
              <td style="color:var(--text-muted); font-size:13px">{{ u.email }}</td>
              <td>
                <select
                  class="admin-role-select"
                  :value="u.role"
                  :disabled="u._id === authStore.user?._id || roleUpdatingId === u._id"
                  @change="changeUserRole(u, $event)"
                  :aria-label="`Role for ${u.username}`"
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td>
                <span class="fm-badge image">{{ u.imageCount }}</span>
              </td>
              <td style="font-size:12.5px; color:var(--text-secondary)">{{ formatSize(u.totalBytes || 0) }}</td>
              <td style="font-size:12.5px; color:var(--text-muted)">{{ formatDate(u.createdAt) }}</td>
              <td class="fm-actions-cell">
                <button class="fm-icon-btn" title="Reset Password" @click="openResetPassword(u)">
                  <KeyRound :size="13" />
                </button>
                <button class="fm-icon-btn danger" title="Delete User"
                  :disabled="u._id === authStore.user?._id"
                  @click="openDeleteUser(u)">
                  <Trash2 :size="13" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ===== Create User Modal ===== -->
    <div v-if="modal.createUser" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><UserPlus :size="16" /><h3>Create New User</h3></div>
        <div class="fm-modal-body">
          <div class="form-group">
            <label>Username</label>
            <div class="input-wrap">
              <span class="input-icon"><User :size="13" /></span>
              <input v-model="form.username" class="fm-modal-input" style="padding-left:32px" placeholder="username" />
            </div>
          </div>
          <div class="form-group">
            <label>Email</label>
            <div class="input-wrap">
              <span class="input-icon"><Mail :size="13" /></span>
              <input v-model="form.email" class="fm-modal-input" style="padding-left:32px" type="email" placeholder="user@example.com" />
            </div>
          </div>
          <div class="form-group">
            <label>Password</label>
            <div class="input-wrap">
              <span class="input-icon"><Lock :size="13" /></span>
              <input v-model="form.password" class="fm-modal-input" style="padding-left:32px" type="password" placeholder="min 6 characters" />
            </div>
          </div>
          <div class="form-group">
            <label>Role</label>
            <select v-model="form.role" class="fm-modal-input">
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitCreateUser" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Create User
          </button>
        </div>
      </div>
    </div>

    <!-- ===== Reset Password Modal ===== -->
    <div v-if="modal.resetPassword" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><KeyRound :size="16" /><h3>Reset Password — {{ modal.targetUser?.username }}</h3></div>
        <div class="fm-modal-body">
          <div class="input-wrap">
            <span class="input-icon"><Lock :size="13" /></span>
            <input v-model="form.newPassword" class="fm-modal-input" style="padding-left:32px" type="password" placeholder="New password (min 6 chars)" @keyup.enter="submitResetPassword" autofocus />
          </div>
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitResetPassword" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Reset
          </button>
        </div>
      </div>
    </div>

    <!-- ===== Delete Confirm Modal ===== -->
    <div v-if="modal.deleteUser" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Delete User</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            Permanently delete <strong>{{ modal.targetUser?.username }}</strong>?<br/>
            This will remove their account, <strong>all {{ modal.targetUser?.imageCount }} image(s)</strong>, and their upload folder.
          </p>
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-danger" @click="submitDeleteUser" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Delete Permanently
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import api from '../api/axios'
import {
  ImageIcon, LogOut, Shield, Users, User, UserCheck, UserPlus, LayoutGrid,
  Loader2, AlertCircle, Trash2, KeyRound, Mail, Lock, Database, Search, X
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const toastStore = useToastStore()

const users = ref([])
const loading = ref(false)
const error = ref('')
const searchQuery = ref('')
const roleUpdatingId = ref(null)

const filteredUsers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return users.value
  return users.value.filter(
    (u) => u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
  )
})

const totalImages = computed(() => users.value.reduce((a, u) => a + (u.imageCount || 0), 0))
const totalStorageBytes = computed(() => users.value.reduce((a, u) => a + (u.totalBytes || 0), 0))

const modal = ref({
  createUser: false, resetPassword: false, deleteUser: false,
  targetUser: null, error: '', loading: false,
})
const form = ref({ username: '', email: '', password: '', role: 'user', newPassword: '' })

function closeModals() {
  Object.assign(modal.value, {
    createUser: false, resetPassword: false, deleteUser: false,
    targetUser: null, error: '', loading: false,
  })
  form.value = { username: '', email: '', password: '', role: 'user', newPassword: '' }
}

async function fetchUsers() {
  loading.value = true; error.value = ''
  try {
    const { data } = await api.get('/admin/users')
    users.value = data
  } catch (err) {
    error.value = err.response?.data?.message || 'Failed to load users'
  } finally {
    loading.value = false
  }
}

async function changeUserRole(targetUser, event) {
  const nextRole = event.target.value
  const prevRole = targetUser.role
  roleUpdatingId.value = targetUser._id
  try {
    await api.patch(`/admin/users/${targetUser._id}/role`, { role: nextRole })
    targetUser.role = nextRole
    toastStore.success(`Updated ${targetUser.username}'s role to ${nextRole}`)
  } catch (err) {
    event.target.value = prevRole
    toastStore.error(err.response?.data?.message || 'Failed to update role')
  } finally {
    roleUpdatingId.value = null
  }
}

function openCreateUser() { closeModals(); modal.value.createUser = true }
async function submitCreateUser() {
  if (!form.value.username || !form.value.email || !form.value.password) {
    modal.value.error = 'All fields are required'; return
  }
  modal.value.loading = true; modal.value.error = ''
  try {
    const { data } = await api.post('/admin/users', {
      username: form.value.username, email: form.value.email,
      password: form.value.password, role: form.value.role,
    })
    users.value.unshift(data.user)
    toastStore.success(`User "${data.user.username}" created`)
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed to create user'
    modal.value.loading = false
  }
}

function openResetPassword(u) { closeModals(); modal.value.resetPassword = true; modal.value.targetUser = u }
async function submitResetPassword() {
  if (!form.value.newPassword || form.value.newPassword.length < 6) {
    modal.value.error = 'Password must be at least 6 characters'; return
  }
  modal.value.loading = true; modal.value.error = ''
  try {
    const username = modal.value.targetUser.username
    await api.put(`/admin/users/${modal.value.targetUser._id}/password`, { password: form.value.newPassword })
    toastStore.success(`Password updated for "${username}"`)
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed to reset password'
    modal.value.loading = false
  }
}

function openDeleteUser(u) { closeModals(); modal.value.deleteUser = true; modal.value.targetUser = u }
async function submitDeleteUser() {
  modal.value.loading = true; modal.value.error = ''
  try {
    const target = modal.value.targetUser
    await api.delete(`/admin/users/${target._id}`)
    users.value = users.value.filter(u => u._id !== target._id)
    toastStore.success(`Deleted user "${target.username}"`)
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed to delete user'
    modal.value.loading = false
  }
}

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function formatDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
function handleLogout() { authStore.logout(); router.push('/login') }

function onKeyDown(e) {
  if (e.key === 'Escape') closeModals()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  fetchUsers()
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})
</script>
