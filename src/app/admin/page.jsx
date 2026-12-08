"use client"
import ShieldIcon from '@mui/icons-material/Shield';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DashboardIcon from '@mui/icons-material/Dashboard';
import LogoutIcon from '@mui/icons-material/Logout';
import GroupIcon from '@mui/icons-material/Group';
import StorageIcon from '@mui/icons-material/Storage';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import ErrorIcon from '@mui/icons-material/Error';
import PersonIcon from '@mui/icons-material/Person';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import DeleteIcon from '@mui/icons-material/Delete';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import HistoryIcon from '@mui/icons-material/History';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import MailIcon from '@mui/icons-material/Mail';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloudIcon from '@mui/icons-material/Cloud';
import AdminStoragePanel from '../../components/AdminStoragePanel';

import React, { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '../../stores/useAuthStore'
import { useConfirmStore } from '../../stores/useConfirmStore'
import api from '../../api/axios'
import toast from 'react-hot-toast'
import { compareNaturalValues } from '../../utils/naturalSort'


import { initiateSocketConnection, disconnectSocket } from '../../api/socket'

export default function AdminView() {
  const router = useRouter()
  const { user: currentUser, logout, token } = useAuthStore()
  const { ask } = useConfirmStore()
  const [showProfileDropdown, setShowProfileDropdown] = useState(false)
  const dropdownRef = React.useRef(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)

  const [users, setUsers] = useState([])
  const [workspaces, setWorkspaces] = useState([])
  const [logs, setLogs] = useState([])
  const [view, setView] = useState('users')
  const [logsPage, setLogsPage] = useState(1)
  const [logActionFilter, setLogActionFilter] = useState('all')
  const [logUserFilter, setLogUserFilter] = useState('all')
  const LOGS_PER_PAGE = 10
  const logActionOptions = useMemo(() => (
    [...new Set(logs.map(log => log.action).filter(Boolean))].sort(compareNaturalValues)
  ), [logs])
  const logUserOptions = useMemo(() => (
    [...new Map(logs.filter(log => log.userId).map(log => [log.userId, log.username || log.userId])).entries()]
      .sort((a, b) => compareNaturalValues(a[1], b[1]))
  ), [logs])
  const filteredLogs = useMemo(() => logs.filter(log => {
    if (logActionFilter !== 'all' && log.action !== logActionFilter) return false
    if (logUserFilter !== 'all' && log.userId !== logUserFilter) return false
    return true
  }), [logs, logActionFilter, logUserFilter])
  const paginatedLogs = useMemo(() => {
    const start = (logsPage - 1) * LOGS_PER_PAGE
    return filteredLogs.slice(start, start + LOGS_PER_PAGE)
  }, [filteredLogs, logsPage])
  const totalLogPages = Math.ceil(filteredLogs.length / LOGS_PER_PAGE) || 1

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isMounted, setIsMounted] = useState(false)

  const totalFiles = useMemo(() => users.reduce((a, u) => a + (u.fileCount || 0), 0), [users])
  const totalWorkspaceStorage = useMemo(() => workspaces.reduce((a, w) => a + (w.totalSize || 0), 0), [workspaces])

  const [modal, setModal] = useState({
    createUser: false, resetPassword: false, updateQuota: false,
    targetUser: null, targetWorkspace: null, error: '', loading: false,
  })
  const [form, setForm] = useState({ username: '', email: '', password: '', role: 'user', newPassword: '', quotaMB: 500, storageProvider: 'gridfs' })
  const [storageConfig, setStorageConfig] = useState(null)
  const [migratingUserId, setMigratingUserId] = useState(null)

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const closeModals = () => {
    setModal({ createUser: false, resetPassword: false, updateQuota: false, targetUser: null, targetWorkspace: null, error: '', loading: false })
    setForm({ username: '', email: '', password: '', role: 'user', newPassword: '', quotaMB: 500, storageProvider: storageConfig?.defaultProvider || 'gridfs' })
  }

  async function fetchStorageConfig() {
    try {
      const { data } = await api.get('/admin/storage/config')
      setStorageConfig(data.config || null)
    } catch {
      // Non-blocking fallback
    }
  }

  async function fetchUsers() {
    setLoading(true); setError('')
    try { const { data } = await api.get('/admin/users'); setUsers(data) }
    catch (err) { const msg = err.response?.data?.message || 'Failed to load users'; setError(msg); toast.error(msg) }
    finally { setLoading(false) }
  }

  async function fetchWorkspaces() {
    setLoading(true); setError('')
    try { const { data } = await api.get('/admin/workspaces'); setWorkspaces(data) }
    catch (err) { const msg = err.response?.data?.message || 'Failed to load workspaces'; setError(msg); toast.error(msg) }
    finally { setLoading(false) }
  }

  async function fetchLogs() {
    setLoading(true); setError('')
    try { const { data } = await api.get('/admin/logs'); setLogs(data) }
    catch (err) { const msg = err.response?.data?.message || 'Failed to load logs'; setError(msg); toast.error(msg) }
    finally { setLoading(false) }
  }

  async function handleExportLogs(format) {
    try {
      const { data } = await api.get(`/admin/logs/export?format=${format}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `tarcin-audit-logs.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export audit logs')
    }
  }

  const openCreateUser = () => {
    setForm(prev => ({ ...prev, storageProvider: storageConfig?.defaultProvider || 'gridfs' }))
    setModal(prev => ({ ...prev, createUser: true }))
  }
  async function submitCreateUser() {
    if (!form.username || !form.email || !form.password) { setModal(prev => ({ ...prev, error: 'All fields are required' })); return }
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      const { data } = await api.post('/admin/users', { username: form.username, email: form.email, password: form.password, role: form.role, storageProvider: form.storageProvider })
      setUsers(prev => [data.user, ...prev]); toast.success("User created"); closeModals()
    } catch (err) { const msg = err.response?.data?.message || 'Failed to create user'; setModal(prev => ({ ...prev, error: msg, loading: false })); toast.error(msg) }
  }

  async function handleAssignUserProvider(u, provider) {
    try {
      await api.patch(`/admin/storage/users/${u._id}`, { storageProvider: provider })
      setUsers(prev => prev.map(item => item._id === u._id ? { ...item, storageProvider: provider } : item))
      toast.success(`${u.username} assigned to ${provider.toUpperCase()}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user storage provider')
    }
  }

  async function handleMigrateUserAssets(u) {
    const confirmed = await ask({
      title: `Migrate Assets for ${u.username}?`,
      message: `Existing assets not on ${String(u.storageProvider || 'gridfs').toUpperCase()} will be copied to ${String(u.storageProvider || 'gridfs').toUpperCase()} while keeping all CDN URLs constant.`,
      confirmText: 'Migrate Assets',
    })
    if (!confirmed) return
    setMigratingUserId(u._id)
    try {
      const { data } = await api.post(`/admin/storage/users/${u._id}/migrate`)
      toast.success(data.message || 'Migration complete')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Migration failed')
    } finally {
      setMigratingUserId(null)
    }
  }

  async function handleAssignWorkspaceProvider(ws, provider) {
    try {
      await api.patch(`/admin/storage/workspaces/${ws._id}`, { storageProvider: provider })
      setWorkspaces(prev => prev.map(item => item._id === ws._id ? { ...item, storageProvider: provider } : item))
      toast.success(`Workspace "${ws.name}" assigned to ${provider.toUpperCase()}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update workspace storage provider')
    }
  }

  const openResetPassword = (u) => setModal(prev => ({ ...prev, resetPassword: true, targetUser: u }))
  async function submitResetPassword() {
    if (!form.newPassword || form.newPassword.length < 6) { setModal(prev => ({ ...prev, error: 'Password must be at least 6 characters' })); return }
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try { await api.put(`/admin/users/${modal.targetUser._id}/password`, { password: form.newPassword }); toast.success("Password reset successful"); closeModals() }
    catch (err) { const msg = err.response?.data?.message || 'Failed to reset password'; setModal(prev => ({ ...prev, error: msg, loading: false })); toast.error(msg) }
  }

  const openDeleteUser = async (u) => {
    const confirmed = await ask({ title: `Delete User: ${u.username}?`, message: `Are you sure you want to permanently delete this user and all their assets? This action is irreversible.`, confirmText: 'Delete Permanently', isDanger: true })
    if (!confirmed) return
    setLoading(true)
    try { await api.delete(`/admin/users/${u._id}`); setUsers(prev => prev.filter(user => user._id !== u._id)); toast.success("User deleted successfully") }
    catch (err) { toast.error(err.response?.data?.message || 'Failed to delete user') }
    finally { setLoading(false) }
  }

  const handleReset2FA = async (u) => {
    const confirmed = await ask({ title: `Reset 2FA for ${u.username}?`, message: `This will clear their existing secret and require them to set up 2FA again on their next login. Continue?`, confirmText: 'Reset 2FA', isDanger: true })
    if (!confirmed) return
    setLoading(true)
    try { await api.post(`/admin/users/${u._id}/2fa/reset`); toast.success(`2FA reset for ${u.username}`) }
    catch (err) { toast.error(err.response?.data?.message || 'Failed to reset 2FA') }
    finally { setLoading(false) }
  }

  const openDeleteWorkspace = async (ws) => {
    const confirmed = await ask({ title: `Delete Workspace: ${ws.name}?`, message: `This will permanently delete the workspace and ALL folders and assets inside it. This action cannot be undone.`, confirmText: 'Delete Workspace', isDanger: true })
    if (!confirmed) return
    setLoading(true)
    try { await api.delete(`/admin/workspaces/${ws._id}`); setWorkspaces(prev => prev.filter(w => w._id !== ws._id)); toast.success("Workspace deleted") }
    catch (err) { toast.error(err.response?.data?.message || 'Failed to delete workspace') }
    finally { setLoading(false) }
  }

  const openUpdateQuota = (u) => {
    const mb = Math.round((u.quotaBytes || 524288000) / (1024 * 1024))
    setForm(prev => ({ ...prev, quotaMB: mb }))
    setModal(prev => ({ ...prev, updateQuota: true, targetUser: u }))
  }
  async function submitUpdateQuota() {
    const bytes = parseInt(form.quotaMB) * 1024 * 1024
    if (isNaN(bytes) || bytes < 0) { setModal(prev => ({ ...prev, error: 'Please enter a valid number' })); return }
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      const { data } = await api.put(`/admin/users/${modal.targetUser._id}/quota`, { quotaBytes: bytes })
      setUsers(prev => prev.map(u => u._id === modal.targetUser._id ? { ...u, quotaBytes: data.quotaBytes } : u))
      toast.success("Quota updated"); closeModals()
    } catch (err) { const msg = err.response?.data?.message || 'Failed to update quota'; setModal(prev => ({ ...prev, error: msg, loading: false })); toast.error(msg) }
  }

  function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024; const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }
  function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }
  const handleLogout = () => { logout() }

  useEffect(() => {
    const closeDD = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowProfileDropdown(false)
      }
    }
    document.addEventListener('mousedown', closeDD)
    return () => document.removeEventListener('mousedown', closeDD)
  }, [])

  useEffect(() => {
    setIsMounted(true)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const tab = params.get('view')
      if (tab === 'storage') setView('storage')
      const gd = params.get('gdrive')
      if (gd === 'connected') toast.success('Google Drive connected successfully!')
      else if (gd === 'error') toast.error(`Google Drive connection failed: ${params.get('reason') || 'unknown error'}`)
    }
  }, [])

  // Socket listener for real-time logs
  useEffect(() => {
    if (!token) return
    const socket = initiateSocketConnection(token)

    const handleNewLog = (log) => {
      setLogs(prev => [log, ...prev].slice(0, 1000))
    }

    socket.on('LOG_ADDED', handleNewLog)

    return () => {
      socket.off('LOG_ADDED', handleNewLog)
      disconnectSocket()
    }
  }, [token])

  useEffect(() => {
    if (token) {
      fetchWorkspaces()
      fetchStorageConfig()
    }
  }, [token])

  useEffect(() => {
    if (view === 'users') fetchUsers()
    else if (view === 'workspaces') fetchWorkspaces()
    else if (view === 'logs') fetchLogs()
    else if (view === 'storage') fetchStorageConfig()
  }, [view])

  useEffect(() => {
    setLogsPage(1)
  }, [logActionFilter, logUserFilter])

  if (!isMounted) return null

  return (
    <>
      <style>{ADMIN_CSS}</style>
      <div className="adm-app">
        {/* Top Bar */}
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <div className="adm-logo-wrap" onClick={() => router.push('/dashboard')} style={{ cursor: 'pointer' }}>
              <div className="adm-logo-icon">
                <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <span className="adm-logo-text">TarcinCDN</span>
            </div>
            <div className="adm-admin-badge">
              <ShieldIcon sx={{ fontSize: 12 }} /> Admin Panel
            </div>
          </div>

          <div className="adm-topbar-right">
            <div
              ref={dropdownRef}
              className="adm-user-pill"
              onClick={() => setShowProfileDropdown(p => !p)}
              style={{ position: 'relative', cursor: 'pointer' }}
            >
              <div className="adm-avatar">{currentUser?.username?.[0]?.toUpperCase()}</div>
              <span className="adm-username">{currentUser?.username}</span>
              <ExpandMoreIcon sx={{ fontSize: 13, color: '#64748b' }} />
              {showProfileDropdown && (
                <div className="adm-profile-dropdown">
                  <button className="adm-profile-dd-item" onClick={() => { setShowProfileDropdown(false); router.push('/dashboard') }}>
                    <DashboardIcon sx={{ fontSize: 14, color: '#5c9eff' }} /> Dashboard
                  </button>
                  <div className="adm-profile-dd-divider" />
                  <button className="adm-profile-dd-item danger" onClick={() => { setShowProfileDropdown(false); handleLogout() }}>
                    <LogoutIcon sx={{ fontSize: 14 }} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Body */}
        <div className="adm-body">

          {/* Stats Bar */}
          <div className="adm-stats">
            <div className="adm-stat-card">
              <div className="adm-stat-icon-wrap" style={{ background: 'rgba(96,165,250,0.12)' }}>
                <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="#5c9eff"><path d="M287-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47ZM80-160v-112q0-33 17-62t47-44q51-26 115-44t141-18h14q6 0 12 2-8 18-13.5 37.5T404-360h-4q-71 0-127.5 18T180-306q-9 5-14.5 14t-5.5 20v32h252q6 21 16 41.5t22 38.5H80Zm560 40-12-60q-12-5-22.5-10.5T584-204l-58 18-40-68 46-40q-2-14-2-26t2-26l-46-40 40-68 58 18q11-8 21.5-13.5T628-460l12-60h80l12 60q12 5 22.5 11t21.5 15l58-20 40 70-46 40q2 12 2 25t-2 25l46 40-40 68-58-18q-11 8-21.5 13.5T732-180l-12 60h-80Zm96.5-143.5Q760-287 760-320t-23.5-56.5Q713-400 680-400t-56.5 23.5Q600-353 600-320t23.5 56.5Q647-240 680-240t56.5-23.5Zm-280-320Q480-607 480-640t-23.5-56.5Q433-720 400-720t-56.5 23.5Q320-673 320-640t23.5 56.5Q367-560 400-560t56.5-23.5ZM400-640Zm12 400Z"/></svg>
              </div>
              <div>
                <div className="adm-stat-value">{users.length}</div>
                <div className="adm-stat-label">Total Users</div>
              </div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-icon-wrap" style={{ background: 'rgba(167,139,250,0.12)' }}>
                <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="#a78bfa"><path d="M0-240v-63q0-43 44-70t116-27q13 0 25 .5t23 2.5q-14 21-21 44t-7 48v65H0Zm240 0v-65q0-32 17.5-58.5T307-410q32-20 76.5-30t96.5-10q53 0 97.5 10t76.5 30q32 20 49 46.5t17 58.5v65H240Zm540 0v-65q0-26-6.5-49T754-397q11-2 22.5-2.5t23.5-.5q72 0 116 26.5t44 70.5v63H780Zm-455-80h311q-10-20-55.5-35T480-370q-55 0-100.5 15T325-320ZM160-440q-33 0-56.5-23.5T80-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T160-440Zm640 0q-33 0-56.5-23.5T720-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T800-440Zm-320-40q-50 0-85-35t-35-85q0-51 35-85.5t85-34.5q51 0 85.5 34.5T600-600q0 50-34.5 85T480-480Zm0-80q17 0 28.5-11.5T520-600q0-17-11.5-28.5T480-640q-17 0-28.5 11.5T440-600q0 17 11.5 28.5T480-560Zm1 240Zm-1-280Z"/></svg>
              </div>
              <div>
                <div className="adm-stat-value">{workspaces.length}</div>
                <div className="adm-stat-label">Workspaces</div>
              </div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-icon-wrap" style={{ background: 'rgba(52,211,153,0.12)' }}>
                <StorageIcon sx={{ fontSize: 18, color: '#34d399' }} />
              </div>
              <div>
                <div className="adm-stat-value">{formatBytes(totalWorkspaceStorage)}</div>
                <div className="adm-stat-label">WS Storage</div>
              </div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-icon-wrap" style={{ background: 'rgba(251,191,36,0.12)' }}>
                <InsertDriveFileIcon sx={{ fontSize: 18, color: '#fbbf24' }} />
              </div>
              <div>
                <div className="adm-stat-value">{totalFiles}</div>
                <div className="adm-stat-label">Total Files</div>
              </div>
            </div>
          </div>

          {/* View Switcher Tabs */}
          <div className="adm-tabs">
            <button className={`adm-tab ${view === 'users' ? 'active' : ''}`} onClick={() => setView('users')}>
              <svg xmlns="http://www.w3.org/2000/svg" height="14px" viewBox="0 -960 960 960" width="14px" fill="currentColor"><path d="M287-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47ZM80-160v-112q0-33 17-62t47-44q51-26 115-44t141-18h14q6 0 12 2-8 18-13.5 37.5T404-360h-4q-71 0-127.5 18T180-306q-9 5-14.5 14t-5.5 20v32h252q6 21 16 41.5t22 38.5H80Zm560 40-12-60q-12-5-22.5-10.5T584-204l-58 18-40-68 46-40q-2-14-2-26t2-26l-46-40 40-68 58 18q11-8 21.5-13.5T628-460l12-60h80l12 60q12 5 22.5 11t21.5 15l58-20 40 70-46 40q2 12 2 25t-2 25l46 40-40 68-58-18q-11 8-21.5 13.5T732-180l-12 60h-80Zm96.5-143.5Q760-287 760-320t-23.5-56.5Q713-400 680-400t-56.5 23.5Q600-353 600-320t23.5 56.5Q647-240 680-240t56.5-23.5Zm-280-320Q480-607 480-640t-23.5-56.5Q433-720 400-720t-56.5 23.5Q320-673 320-640t23.5 56.5Q367-560 400-560t56.5-23.5ZM400-640Zm12 400Z"/></svg> User Management
            </button>
            <button className={`adm-tab ${view === 'workspaces' ? 'active' : ''}`} onClick={() => setView('workspaces')}>
              <svg xmlns="http://www.w3.org/2000/svg" height="14px" viewBox="0 -960 960 960" width="14px" fill="currentColor"><path d="M0-240v-63q0-43 44-70t116-27q13 0 25 .5t23 2.5q-14 21-21 44t-7 48v65H0Zm240 0v-65q0-32 17.5-58.5T307-410q32-20 76.5-30t96.5-10q53 0 97.5 10t76.5 30q32 20 49 46.5t17 58.5v65H240Zm540 0v-65q0-26-6.5-49T754-397q11-2 22.5-2.5t23.5-.5q72 0 116 26.5t44 70.5v63H780Zm-455-80h311q-10-20-55.5-35T480-370q-55 0-100.5 15T325-320ZM160-440q-33 0-56.5-23.5T80-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T160-440Zm640 0q-33 0-56.5-23.5T720-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T800-440Zm-320-40q-50 0-85-35t-35-85q0-51 35-85.5t85-34.5q51 0 85.5 34.5T600-600q0 50-34.5 85T480-480Zm0-80q17 0 28.5-11.5T520-600q0-17-11.5-28.5T480-640q-17 0-28.5 11.5T440-600q0 17 11.5 28.5T480-560Zm1 240Zm-1-280Z"/></svg> Workspace Management
            </button>
            <button className={`adm-tab ${view === 'logs' ? 'active' : ''}`} onClick={() => setView('logs')}>
              <HistoryIcon sx={{ fontSize: 14 }} /> Logs
            </button>
            <button className={`adm-tab ${view === 'storage' ? 'active' : ''}`} onClick={() => setView('storage')}>
              <CloudIcon sx={{ fontSize: 14 }} /> Storage Providers
            </button>
          </div>

          {/* Toolbar */}
          <div className="adm-toolbar">
            <h2 className="adm-title">
              {view === 'users' ? <><svg xmlns="http://www.w3.org/2000/svg" height="16px" viewBox="0 -960 960 960" width="16px" fill="currentColor"><path d="M287-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47ZM80-160v-112q0-33 17-62t47-44q51-26 115-44t141-18h14q6 0 12 2-8 18-13.5 37.5T404-360h-4q-71 0-127.5 18T180-306q-9 5-14.5 14t-5.5 20v32h252q6 21 16 41.5t22 38.5H80Zm560 40-12-60q-12-5-22.5-10.5T584-204l-58 18-40-68 46-40q-2-14-2-26t2-26l-46-40 40-68 58 18q11-8 21.5-13.5T628-460l12-60h80l12 60q12 5 22.5 11t21.5 15l58-20 40 70-46 40q2 12 2 25t-2 25l46 40-40 68-58-18q-11 8-21.5 13.5T732-180l-12 60h-80Zm96.5-143.5Q760-287 760-320t-23.5-56.5Q713-400 680-400t-56.5 23.5Q600-353 600-320t23.5 56.5Q647-240 680-240t56.5-23.5Zm-280-320Q480-607 480-640t-23.5-56.5Q433-720 400-720t-56.5 23.5Q320-673 320-640t23.5 56.5Q367-560 400-560t56.5-23.5ZM400-640Zm12 400Z"/></svg> User Management</> 
               : view === 'workspaces' ? <><svg xmlns="http://www.w3.org/2000/svg" height="16px" viewBox="0 -960 960 960" width="16px" fill="currentColor"><path d="M0-240v-63q0-43 44-70t116-27q13 0 25 .5t23 2.5q-14 21-21 44t-7 48v65H0Zm240 0v-65q0-32 17.5-58.5T307-410q32-20 76.5-30t96.5-10q53 0 97.5 10t76.5 30q32 20 49 46.5t17 58.5v65H240Zm540 0v-65q0-26-6.5-49T754-397q11-2 22.5-2.5t23.5-.5q72 0 116 26.5t44 70.5v63H780Zm-455-80h311q-10-20-55.5-35T480-370q-55 0-100.5 15T325-320ZM160-440q-33 0-56.5-23.5T80-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T160-440Zm640 0q-33 0-56.5-23.5T720-520q0-34 23.5-57t56.5-23q34 0 57 23t23 57q0 33-23 56.5T800-440Zm-320-40q-50 0-85-35t-35-85q0-51 35-85.5t85-34.5q51 0 85.5 34.5T600-600q0 50-34.5 85T480-480Zm0-80q17 0 28.5-11.5T520-600q0-17-11.5-28.5T480-640q-17 0-28.5 11.5T440-600q0 17 11.5 28.5T480-560Zm1 240Zm-1-280Z"/></svg> Workspace Management</>
               : view === 'storage' ? <><CloudIcon sx={{ fontSize: 16 }} /> Storage Providers & Policy</>
               : <><HistoryIcon sx={{ fontSize: 16 }} /> System Logs</>}
            </h2>
            {view === 'users' && (
              <button className="adm-btn-primary" onClick={openCreateUser}>
                <PersonAddIcon sx={{ fontSize: 14 }} /> New User
              </button>
            )}
          </div>

          {/* Content Area */}
          <div className="adm-table-wrap">
            {loading ? (
              <div style={{ padding: '24px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="adm-skeleton" style={{ height: '54px', borderRadius: '10px' }} />
                  ))}
                </div>
              </div>
            ) : error ? (
              <div className="adm-error"><ErrorIcon sx={{ fontSize: 14 }} /> {error}</div>
            ) : view === 'storage' ? (
              <AdminStoragePanel onConfigUpdated={setStorageConfig} />
            ) : view === 'users' ? (
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>User</th><th>Email</th><th>Role</th><th>Platform</th><th>Files</th>
                    <th>Storage Usage</th><th>Joined</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u._id} className="adm-table-row">
                      <td className="adm-name-cell">
                        <div className="adm-avatar-sm">{u.username[0].toUpperCase()}</div>
                        <span style={{ fontWeight: 600, color: '#1e293b' }}>{u.username}</span>
                        {u.userId === currentUser?.userId && <span className="adm-you-badge">you</span>}
                      </td>
                      <td style={{ color: '#64748b', fontSize: '13px' }}>{u.email}</td>
                      <td>
                        <span className={`adm-role-badge ${u.role === 'admin' ? 'admin' : 'user'}`}>
                          {u.role === 'admin' ? <ShieldIcon sx={{ fontSize: 10 }} /> : <PersonIcon sx={{ fontSize: 10 }} />} {u.role}
                        </span>
                      </td>
                      <td>
                        <select
                          value={u.storageProvider || 'gridfs'}
                          onChange={(e) => handleAssignUserProvider(u, e.target.value)}
                          style={{ padding: '4px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#f8faff', color: '#1e293b', fontSize: '12px', fontWeight: 600 }}
                        >
                          <option value="gridfs">GridFS</option>
                          <option value="s3" disabled={!storageConfig?.enabledProviders?.s3}>S3 / R2</option>
                          <option value="gdrive" disabled={!storageConfig?.enabledProviders?.gdrive}>Google Drive</option>
                        </select>
                      </td>
                      <td><span className="adm-badge">{u.fileCount || 0}</span></td>
                      <td>
                        <div className="adm-storage-cell">
                          <div className="adm-storage-info">
                            <span style={{ color: '#64748b' }}>{formatBytes(u.usedBytes || 0)}</span>
                            <span style={{ color: '#94a3b8' }}>/</span>
                            <span style={{ color: '#64748b' }}>{formatBytes(u.quotaBytes || 524288000)}</span>
                          </div>
                          <div className="adm-progress-bar">
                            <div
                              className={`adm-progress-fill ${((u.usedBytes || 0) / (u.quotaBytes || 524288000)) > 0.9 ? 'danger' : ''}`}
                              style={{ width: `${Math.min(100, ((u.usedBytes || 0) / (u.quotaBytes || 524288000)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '12.5px', color: '#64748b' }}>{formatDate(u.createdAt)}</td>
                      <td className="adm-actions-cell">
                        <button className="adm-icon-btn" title="Migrate User Assets to Assigned Platform" disabled={migratingUserId === u._id} onClick={() => handleMigrateUserAssets(u)}>
                          <AutorenewIcon className={migratingUserId === u._id ? 'spin' : ''} sx={{ fontSize: 13 }} />
                        </button>
                        <button className="adm-icon-btn" title="Set Storage Quota" onClick={() => openUpdateQuota(u)}><StorageIcon sx={{ fontSize: 13 }} /></button>
                        <button className="adm-icon-btn" title="Reset 2FA Security" onClick={() => handleReset2FA(u)}><ShieldIcon sx={{ fontSize: 13 }} /></button>
                        <button className="adm-icon-btn" title="Reset Password" onClick={() => openResetPassword(u)}><VpnKeyIcon sx={{ fontSize: 13 }} /></button>
                        <button className="adm-icon-btn danger" title="Delete User" disabled={u.userId === currentUser?.userId} onClick={() => openDeleteUser(u)}><DeleteIcon sx={{ fontSize: 13 }} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : view === 'logs' ? (
              <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', padding: '14px 16px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
                <select
                  value={logActionFilter}
                  onChange={(e) => setLogActionFilter(e.target.value)}
                  style={{ minWidth: 180, padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff', color: '#334155', fontSize: '13px', fontWeight: 600, outline: 'none' }}
                >
                  <option value="all">All actions</option>
                  {logActionOptions.map(action => <option key={action} value={action}>{action}</option>)}
                </select>
                <select
                  value={logUserFilter}
                  onChange={(e) => setLogUserFilter(e.target.value)}
                  style={{ minWidth: 180, padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff', color: '#334155', fontSize: '13px', fontWeight: 600, outline: 'none' }}
                >
                  <option value="all">All users</option>
                  {logUserOptions.map(([userId, username]) => <option key={userId} value={userId}>{username}</option>)}
                </select>
                {(logActionFilter !== 'all' || logUserFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => { setLogActionFilter('all'); setLogUserFilter('all') }}
                    style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#f8fafc', color: '#2563eb', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    Clear filters
                  </button>
                )}
                <span style={{ marginLeft: 'auto', fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
                  Showing {filteredLogs.length} of {logs.length}
                </span>
                <button type="button" onClick={() => handleExportLogs('csv')} style={{ padding: '7px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#f8fafc', color: '#1e293b', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                  Export CSV
                </button>
                <button type="button" onClick={() => handleExportLogs('json')} style={{ padding: '7px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#f8fafc', color: '#1e293b', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                  Export JSON
                </button>
              </div>
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Timestamp</th><th>User</th><th>User ID</th><th>Action</th><th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>No logs found.</td></tr>
                  ) : (
                    paginatedLogs.map(log => (
                      <tr key={log._id} className="adm-table-row">
                        <td style={{ fontSize: '12.5px', color: '#64748b', whiteSpace: 'nowrap' }}>{new Date(log.timestamp).toLocaleString('en-GB')}</td>
                        <td style={{ fontWeight: 600, color: '#1e293b' }}>{log.username}</td>
                        <td style={{ fontSize: '12px', color: '#94a3b8', fontFamily: 'monospace' }}>{log.userId}</td>
                        <td><span className="adm-badge" style={{ background: '#f1f5f9', color: '#475569' }}>{log.action}</span></td>
                        <td style={{ color: '#64748b', fontSize: '13px' }}>{log.details || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {totalLogPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', padding: '16px', borderTop: '1px solid #e2e8f0', background: '#fff', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px' }}>
                  <button disabled={logsPage === 1} onClick={() => setLogsPage(p => p - 1)} style={{ padding: '6px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: logsPage === 1 ? '#f8fafc' : '#fff', color: logsPage === 1 ? '#94a3b8' : '#334155', cursor: logsPage === 1 ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '13px' }}>Previous</button>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 500 }}>Page {logsPage} of {totalLogPages}</span>
                  <button disabled={logsPage === totalLogPages} onClick={() => setLogsPage(p => p + 1)} style={{ padding: '6px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: logsPage === totalLogPages ? '#f8fafc' : '#fff', color: logsPage === totalLogPages ? '#94a3b8' : '#334155', cursor: logsPage === totalLogPages ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '13px' }}>Next</button>
                </div>
              )}
              </>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Workspace Name</th><th>Members</th><th>Platform</th><th>Files</th>
                    <th>Total Storage</th><th>Created On</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.length === 0 ? (
                    <tr><td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>No workspaces found.</td></tr>
                  ) : (
                    workspaces.map(ws => (
                      <tr key={ws._id} className="adm-table-row">
                        <td className="adm-name-cell">
                          <div className="adm-avatar-sm" style={{ background: '#f0f6ff' }}><StorageIcon sx={{ fontSize: 14, color: '#2563eb' }} /></div>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>{ws.name}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span className="adm-badge" style={{ alignSelf: 'flex-start' }}>{ws.members?.length || 0} members</span>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>Owner: {ws.members?.find(m => m.role === 'Owner')?.user?.username || 'Unknown'}</span>
                          </div>
                        </td>
                        <td>
                          <select
                            value={ws.storageProvider || 'gridfs'}
                            onChange={(e) => handleAssignWorkspaceProvider(ws, e.target.value)}
                            style={{ padding: '4px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#f8faff', color: '#1e293b', fontSize: '12px', fontWeight: 600 }}
                          >
                            <option value="gridfs">GridFS</option>
                            <option value="s3" disabled={!storageConfig?.enabledProviders?.s3}>S3 / R2</option>
                            <option value="gdrive" disabled={!storageConfig?.enabledProviders?.gdrive}>Google Drive</option>
                          </select>
                        </td>
                        <td><span className="adm-badge">{ws.fileCount || 0}</span></td>
                        <td style={{ fontWeight: 600, color: '#64748b' }}>{formatBytes(ws.totalSize || 0)}</td>
                        <td style={{ fontSize: '12.5px', color: '#64748b' }}>{formatDate(ws.createdAt)}</td>
                        <td className="adm-actions-cell">
                          <button className="adm-icon-btn danger" title="Global Delete Workspace" onClick={() => openDeleteWorkspace(ws)}><DeleteIcon sx={{ fontSize: 13 }} /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* ── Create User Modal ── */}
        {modal.createUser && (
          <div className="adm-modal-overlay" onClick={closeModals}>
            <div className="adm-modal" onClick={e => e.stopPropagation()}>
              <div className="adm-modal-head"><PersonAddIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Create New User</div>
              <div className="adm-modal-body">
                <div className="adm-form-group">
                  <label>Username</label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon"><PersonIcon sx={{ fontSize: 13 }} /></span>
                    <input name="username" value={form.username} onChange={handleInputChange} className="adm-modal-input" style={{ paddingLeft: '36px' }} placeholder="username" />
                  </div>
                </div>
                <div className="adm-form-group">
                  <label>Email</label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon"><MailIcon sx={{ fontSize: 13 }} /></span>
                    <input name="email" value={form.email} onChange={handleInputChange} className="adm-modal-input" style={{ paddingLeft: '36px' }} type="email" placeholder="user@example.com" />
                  </div>
                </div>
                <div className="adm-form-group">
                  <label>Password</label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon"><LockIcon sx={{ fontSize: 13 }} /></span>
                    <input name="password" value={form.password} onChange={handleInputChange} className="adm-modal-input" style={{ paddingLeft: '36px', paddingRight: '40px' }} type={showPassword ? 'text' : 'password'} placeholder="min 6 characters" />
                    <button type="button" className="adm-eye-btn" onClick={() => setShowPassword(p => !p)} tabIndex="-1">
                      <VisibilityIcon sx={{ fontSize: 14 }} />
                    </button>
                  </div>
                </div>
                <div className="adm-form-group">
                  <label>Role</label>
                  <div className="adm-input-wrap">
                    <select name="role" value={form.role} onChange={handleInputChange} className="adm-modal-input" style={{ paddingRight: '36px' }}>
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                    <span className="adm-select-arrow">▾</span>
                  </div>
                </div>
                <div className="adm-form-group">
                  <label>Storage Platform (Admin Assigned)</label>
                  <div className="adm-input-wrap">
                    <select name="storageProvider" value={form.storageProvider} onChange={handleInputChange} className="adm-modal-input" style={{ paddingRight: '36px' }}>
                      <option value="gridfs">MongoDB GridFS (Built-in)</option>
                      <option value="s3" disabled={!storageConfig?.enabledProviders?.s3}>S3 / Cloudflare R2 / MinIO</option>
                      <option value="gdrive" disabled={!storageConfig?.enabledProviders?.gdrive}>Google Drive API</option>
                    </select>
                    <span className="adm-select-arrow">▾</span>
                  </div>
                </div>
                {modal.error && <p className="adm-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="adm-modal-foot">
                <button className="adm-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="adm-modal-btn primary" onClick={submitCreateUser} disabled={modal.loading}>{modal.loading && <AutorenewIcon sx={{ fontSize: 13 }} />} Create User</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Reset Password Modal ── */}
        {modal.resetPassword && (
          <div className="adm-modal-overlay" onClick={closeModals}>
            <div className="adm-modal" onClick={e => e.stopPropagation()}>
              <div className="adm-modal-head"><VpnKeyIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Reset Password — {modal.targetUser?.username}</div>
              <div className="adm-modal-body">
                <div className="adm-input-wrap">
                  <span className="adm-input-icon"><LockIcon sx={{ fontSize: 13 }} /></span>
                  <input name="newPassword" value={form.newPassword} onChange={handleInputChange} className="adm-modal-input" style={{ paddingLeft: '36px', paddingRight: '40px' }} type={showNewPassword ? 'text' : 'password'} placeholder="New password (min 6 chars)" onKeyDown={e => e.key === 'Enter' && submitResetPassword()} autoFocus />
                  <button type="button" className="adm-eye-btn" onClick={() => setShowNewPassword(p => !p)} tabIndex="-1">
                    <VisibilityIcon sx={{ fontSize: 14 }} />
                  </button>
                </div>
                {modal.error && <p className="adm-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="adm-modal-foot">
                <button className="adm-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="adm-modal-btn primary" onClick={submitResetPassword} disabled={modal.loading}>{modal.loading && <AutorenewIcon sx={{ fontSize: 13 }} />} Reset</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Update Quota Modal ── */}
        {modal.updateQuota && (
          <div className="adm-modal-overlay" onClick={closeModals}>
            <div className="adm-modal" onClick={e => e.stopPropagation()}>
              <div className="adm-modal-head"><StorageIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Set Storage Quota — {modal.targetUser?.username}</div>
              <div className="adm-modal-body">
                <p className="adm-modal-sub">Current usage: <strong style={{ color: '#1e293b' }}>{formatBytes(modal.targetUser?.usedBytes || 0)}</strong></p>
                <div className="adm-form-group">
                  <label>Quota (in MB)</label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon"><StorageIcon sx={{ fontSize: 13 }} /></span>
                    <input type="number" name="quotaMB" value={form.quotaMB} onChange={handleInputChange} className="adm-modal-input" style={{ paddingLeft: '36px' }} placeholder="e.g. 500" autoFocus onKeyDown={e => e.key === 'Enter' && submitUpdateQuota()} />
                  </div>
                  <p style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
                    {form.quotaMB >= 1024 ? `Equivalent to ${(form.quotaMB / 1024).toFixed(2)} GB` : `${form.quotaMB} Megabytes`}
                  </p>
                </div>
                {modal.error && <p className="adm-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="adm-modal-foot">
                <button className="adm-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="adm-modal-btn primary" onClick={submitUpdateQuota} disabled={modal.loading}>{modal.loading && <AutorenewIcon sx={{ fontSize: 13 }} />} Save Quota</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

const ADMIN_CSS = `
  
  * { box-sizing: border-box; margin: 0; padding: 0; }

  .adm-app {
    font-family: 'Ubuntu', sans-serif;
    background: #f0f5ff; color: #0f172a;
    min-height: 100vh; display: flex; flex-direction: column;
  }
  .adm-topbar {
    height: 60px; background: #ffffff; border-bottom: 1px solid #e2e8f0;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 24px; flex-shrink: 0; z-index: 100;
  }
  .adm-topbar-left { display: flex; align-items: center; gap: 14px; }
  .adm-topbar-right { display: flex; align-items: center; gap: 12px; }
  .adm-logo-wrap { display: flex; align-items: center; gap: 10px; }
  .adm-logo-icon { width: 34px; height: 34px; border-radius: 8px; overflow: hidden; flex-shrink: 0; }
  .adm-logo-text { font-weight: 800; font-size: 17px; color: #0f172a; letter-spacing: -0.4px; }
  .adm-admin-badge {
    display: flex; align-items: center; gap: 6px;
    background: #f0f6ff; border: 1px solid #bfd9ff;
    color: #2563eb; padding: 4px 12px; border-radius: 20px;
    font-size: 12px; font-weight: 700;
  }
  .adm-btn-dashboard {
    display: flex; align-items: center; gap: 7px; padding: 7px 16px;
    background: #ffffff; color: #64748b; border: 1.5px solid #e2e8f0;
    border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer;
    font-family: 'Ubuntu', inherit; transition: all 0.15s;
  }
  .adm-btn-dashboard:hover { border-color: #2563eb; color: #2563eb; background: #f0f6ff; }
  .adm-user-pill { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border-radius: 24px; transition: background 0.15s; user-select: none; }
  .adm-user-pill:hover { background: #f0f5ff; }
  .adm-avatar {
    width: 34px; height: 34px; border-radius: 50%;
    background: linear-gradient(135deg, #1d4ed8, #2563eb);
    color: #fff; display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 14px; flex-shrink: 0;
    border: 2px solid #bfd9ff;
  }
  .adm-username { font-weight: 600; font-size: 14px; color: #1e293b; }
  .adm-profile-dropdown {
    position: absolute; top: calc(100% + 8px); right: 0;
    background: #ffffff; border: 1px solid #e2e8f0;
    border-radius: 12px; padding: 6px; min-width: 190px;
    z-index: 1000; box-shadow: 0 8px 32px rgba(15,23,42,0.12);
    animation: ddIn 0.15s ease;
  }
  @keyframes ddIn { from { opacity: 0; transform: translateY(-6px) scale(0.97); } to { opacity: 1; transform: none; } }
  .adm-profile-dd-item {
    display: flex; align-items: center; gap: 9px;
    width: 100%; padding: 10px 14px; border-radius: 8px;
    background: none; border: none; color: #475569;
    font-size: 14px; font-family: 'Ubuntu', inherit; font-weight: 500; cursor: pointer; text-align: left;
    transition: all 0.1s;
  }
  .adm-profile-dd-item:hover { background: #f0f5ff; color: #0f172a; }
  .adm-profile-dd-item.danger:hover { background: #fef2f2; color: #dc2626; }
  .adm-profile-dd-divider { height: 1px; background: #e2e8f0; margin: 4px 0; }

  .adm-body { flex: 1; padding: 28px 32px; display: flex; flex-direction: column; gap: 0; max-width: 1400px; width: 100%; margin: 0 auto; }

  .adm-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 28px; }
  .adm-stat-card {
    background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px;
    padding: 20px; display: flex; align-items: center; gap: 16px;
    transition: border-color 0.2s; box-shadow: 0 1px 6px rgba(15,23,42,0.06);
  }
  .adm-stat-card:hover { border-color: #2563eb; }
  .adm-stat-icon-wrap { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .adm-stat-value { font-size: 22px; font-weight: 800; color: #1e293b; line-height: 1; margin-bottom: 4px; }
  .adm-stat-label { font-size: 12px; color: #64748b; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px; }

  .adm-tabs { display: flex; gap: 6px; margin-bottom: 20px; }
  .adm-tab {
    display: flex; align-items: center; gap: 8px;
    padding: 9px 18px; border-radius: 10px; border: 1.5px solid #e2e8f0;
    background: #ffffff; color: #64748b; font-size: 13.5px; font-weight: 600;
    cursor: pointer; font-family: 'Ubuntu', inherit; transition: all 0.15s;
  }
  .adm-tab:hover { border-color: #2563eb; color: #2563eb; background: #f0f6ff; }
  .adm-tab.active { background: #2563eb; border-color: #2563eb; color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,0.25); }

  .adm-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
  .adm-title { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; color: #1e293b; }
  .adm-btn-primary {
    display: flex; align-items: center; gap: 7px; padding: 9px 20px;
    background: #2563eb; color: #fff; border: none; border-radius: 10px;
    font-size: 13.5px; font-weight: 700; cursor: pointer;
    font-family: 'Ubuntu', inherit; transition: all 0.15s;
    box-shadow: 0 4px 12px rgba(37,99,235,0.25);
  }
  .adm-btn-primary:hover { background: #1d4ed8; transform: translateY(-1px); }

  .adm-table-wrap { background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(15,23,42,0.06); }
  .adm-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .adm-table thead tr { background: #f8faff; }
  .adm-table th {
    padding: 12px 16px; text-align: left; font-weight: 700; font-size: 11px;
    color: #94a3b8; letter-spacing: 1px; text-transform: uppercase;
    border-bottom: 1px solid #e2e8f0;
  }
  .adm-table-row { border-bottom: 1px solid #f0f5ff; transition: background 0.1s; }
  .adm-table-row:last-child { border-bottom: none; }
  .adm-table-row:hover { background: #f8faff; }
  .adm-table td { padding: 12px 16px; color: #64748b; vertical-align: middle; }
  .adm-name-cell { display: flex; align-items: center; gap: 10px; }
  .adm-avatar-sm {
    width: 32px; height: 32px; background: linear-gradient(135deg, #1d4ed8, #2563eb);
    border-radius: 50%; display: flex; align-items: center; justify-content: center;
    font-size: 12px; font-weight: 800; color: #fff; flex-shrink: 0;
  }
  .adm-you-badge { background: #f0fdf4; color: #16a34a; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; }
  .adm-role-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; }
  .adm-role-badge.admin { background: #f0f6ff; color: #2563eb; }
  .adm-role-badge.user { background: #f1f5f9; color: #64748b; }
  .adm-badge { background: #f0f6ff; color: #2563eb; font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 6px; }
  .adm-storage-cell { display: flex; flex-direction: column; gap: 5px; min-width: 160px; }
  .adm-storage-info { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .adm-progress-bar { height: 4px; background: #e2e8f0; border-radius: 2px; overflow: hidden; }
  .adm-progress-fill { height: 100%; background: linear-gradient(90deg, #1d4ed8, #5c9eff); border-radius: 2px; transition: width 0.4s; }
  .adm-progress-fill.danger { background: linear-gradient(90deg, #dc2626, #f87171); }
  .adm-actions-cell { display: flex; align-items: center; gap: 6px; }
  .adm-icon-btn {
    width: 30px; height: 30px; border-radius: 7px;
    background: #f0f5ff; border: none; color: #64748b;
    cursor: pointer; display: inline-flex; align-items: center;
    justify-content: center; transition: all 0.15s; flex-shrink: 0;
  }
  .adm-icon-btn:hover { background: #2563eb; color: #fff; }
  .adm-icon-btn.danger:hover { background: #fef2f2; color: #dc2626; }
  .adm-icon-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  .adm-loading { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 60px; color: #64748b; font-size: 14px; }
  .adm-error { display: flex; align-items: center; gap: 8px; padding: 20px; color: #dc2626; background: #fef2f2; border-radius: 10px; margin: 16px; }

  /* Modals */
  .adm-modal-overlay {
    position: fixed; inset: 0; background: rgba(15,23,42,0.5);
    z-index: 1000; display: flex; align-items: center; justify-content: center;
    padding: 16px; backdrop-filter: blur(4px);
  }
  .adm-modal {
    background: #ffffff; border: 1px solid #e2e8f0;
    border-radius: 18px; width: 420px; max-width: 100%;
    box-shadow: 0 20px 60px rgba(15,23,42,0.2);
    animation: modalIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; display: flex; flex-direction: column;
  }
  @keyframes modalIn { from { opacity: 0; transform: scale(0.96) translateY(24px); } to { opacity: 1; transform: none; } }
  .adm-skeleton { background: linear-gradient(90deg, #e8eef6 25%, #f0f5ff 50%, #e8eef6 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  .adm-modal-head {
    display: flex; align-items: center; gap: 10px;
    padding: 18px 22px; border-bottom: 1px solid #e2e8f0;
    font-size: 15px; font-weight: 700; color: #1e293b; flex-shrink: 0;
  }
  .adm-modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
  .adm-modal-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 16px 22px; border-top: 1px solid #e2e8f0; }
  .adm-form-group { display: flex; flex-direction: column; gap: 6px; }
  .adm-form-group label { font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
  .adm-input-wrap { position: relative; }
  .adm-input-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none; }
  .adm-eye-btn {
    position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
    background: none; border: none; color: #94a3b8; cursor: pointer;
    display: flex; align-items: center; padding: 2px;
    transition: color 0.15s;
  }
  .adm-eye-btn:hover { color: #2563eb; }
  .adm-select-arrow {
    position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
    color: #94a3b8; pointer-events: none; font-size: 14px; line-height: 1;
  }
  .adm-modal-input {
    width: 100%; padding: 10px 14px; background: #f8faff;
    border: 1.5px solid #e2e8f0; color: #0f172a; border-radius: 9px;
    font-size: 14px; font-family: 'Ubuntu', inherit; outline: none;
    transition: border-color 0.15s; -webkit-appearance: none;
  }
  .adm-modal-input:focus { border-color: #2563eb; background: #fff; }
  .adm-modal-error { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #dc2626; }
  .adm-modal-sub { font-size: 13px; color: #64748b; }
  .adm-modal-btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 20px; border-radius: 9px; font-size: 14px;
    font-weight: 700; cursor: pointer; border: none; font-family: 'Ubuntu', inherit;
    transition: all 0.15s;
  }
  .adm-modal-btn.primary { background: #2563eb; color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,0.25); }
  .adm-modal-btn.primary:hover { background: #1d4ed8; }
  .adm-modal-btn.ghost { background: #f0f5ff; color: #64748b; border: 1.5px solid #e2e8f0; }
  .adm-modal-btn.ghost:hover { background: #e2e8f0; color: #1e293b; }
  .adm-modal-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .spin { animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
`
