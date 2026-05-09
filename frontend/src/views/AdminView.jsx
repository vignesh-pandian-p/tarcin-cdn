import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import { useConfirmStore } from '../stores/useConfirmStore'
import api from '../api/axios'
import toast from 'react-hot-toast'
import {
  ImageIcon, LogOut, Shield, ShieldAlert, Users, User, UserCheck, UserPlus, LayoutGrid,
  Loader2, AlertCircle, Trash2, KeyRound, Mail, Lock, HardDrive, File, RefreshCw, Eye,
  Database
} from 'lucide-react'

const AdminView = () => {
    const navigate = useNavigate()
    const { user: currentUser, logout } = useAuthStore()
    const { ask } = useConfirmStore()

    const roleDisplay = useMemo(() => ({
        label: 'Admin Mode',
        icon: Shield,
        color: '#fff',
        bg: '#3b82f6'
    }), [])

    const [users, setUsers] = useState([])
    const [workspaces, setWorkspaces] = useState([])
    const [view, setView] = useState('users') // 'users' | 'workspaces'
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const totalFiles = useMemo(() => users.reduce((a, u) => a + (u.fileCount || 0), 0), [users])
    const totalWorkspaceStorage = useMemo(() => workspaces.reduce((a, w) => a + (w.totalSize || 0), 0), [workspaces])

    const [modal, setModal] = useState({
        createUser: false, resetPassword: false, updateQuota: false,
        targetUser: null, targetWorkspace: null, error: '', loading: false,
    })
    const [form, setForm] = useState({ username: '', email: '', password: '', role: 'user', newPassword: '', quotaMB: 500 })

    const handleInputChange = (e) => {
        const { name, value } = e.target
        setForm(prev => ({ ...prev, [name]: value }))
    }

    const closeModals = () => {
        setModal({
            createUser: false, resetPassword: false, updateQuota: false,
            targetUser: null, targetWorkspace: null, error: '', loading: false,
        })
        setForm({ username: '', email: '', password: '', role: 'user', newPassword: '', quotaMB: 500 })
    }

    async function fetchUsers() {
        setLoading(true); setError('')
        try {
            const { data } = await api.get('/admin/users')
            setUsers(data)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load users'
            setError(msg)
            toast.error(msg)
        } finally {
            setLoading(false)
        }
    }

    async function fetchWorkspaces() {
        setLoading(true); setError('')
        try {
            const { data } = await api.get('/admin/workspaces')
            setWorkspaces(data)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to load workspaces'
            setError(msg)
            toast.error(msg)
        } finally {
            setLoading(false)
        }
    }

    const openCreateUser = () => setModal(prev => ({ ...prev, createUser: true }))
    async function submitCreateUser() {
        if (!form.username || !form.email || !form.password) {
            setModal(prev => ({ ...prev, error: 'All fields are required' })); return
        }
        setModal(prev => ({ ...prev, loading: true, error: '' }))
        try {
            const { data } = await api.post('/admin/users', {
                username: form.username, email: form.email,
                password: form.password, role: form.role,
            })
            setUsers(prev => [data.user, ...prev])
            toast.success("User created")
            closeModals()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to create user'
            setModal(prev => ({ ...prev, error: msg, loading: false }))
            toast.error(msg)
        }
    }

    const openResetPassword = (u) => setModal(prev => ({ ...prev, resetPassword: true, targetUser: u }))
    async function submitResetPassword() {
        if (!form.newPassword || form.newPassword.length < 6) {
            setModal(prev => ({ ...prev, error: 'Password must be at least 6 characters' })); return
        }
        setModal(prev => ({ ...prev, loading: true, error: '' }))
        try {
            await api.put(`/admin/users/${modal.targetUser._id}/password`, { password: form.newPassword })
            toast.success("Password reset successful")
            closeModals()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to reset password'
            setModal(prev => ({ ...prev, error: msg, loading: false }))
            toast.error(msg)
        }
    }

    const openDeleteUser = async (u) => {
        const confirmed = await ask({
            title: `Delete User: ${u.username}?`,
            message: `Are you sure you want to permanently delete this user and all their assets? This action is irreversible.`,
            confirmText: 'Delete Permanently',
            isDanger: true
        })
        if (!confirmed) return

        setLoading(true)
        try {
            await api.delete(`/admin/users/${u._id}`)
            setUsers(prev => prev.filter(user => user._id !== u._id))
            toast.success("User deleted successfully")
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete user')
        } finally {
            setLoading(false)
        }
    }

    const handleReset2FA = async (u) => {
        const confirmed = await ask({
            title: `Reset 2FA for ${u.username}?`,
            message: `This will clear their existing secret and require them to set up 2FA again on their next login. Continue?`,
            confirmText: 'Reset 2FA',
            isDanger: true
        })
        if (!confirmed) return

        setLoading(true)
        try {
            await api.post(`/admin/users/${u._id}/2fa/reset`)
            toast.success(`2FA reset for ${u.username}`)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reset 2FA')
        } finally {
            setLoading(false)
        }
    }

    const openDeleteWorkspace = async (ws) => {
        const confirmed = await ask({
            title: `Delete Workspace: ${ws.name}?`,
            message: `This will permanently delete the workspace and ALL folders and assets inside it. This action cannot be undone.`,
            confirmText: 'Delete Workspace',
            isDanger: true
        })
        if (!confirmed) return

        setLoading(true)
        try {
            await api.delete(`/admin/workspaces/${ws._id}`)
            setWorkspaces(prev => prev.filter(w => w._id !== ws._id))
            toast.success("Workspace deleted")
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete workspace')
        } finally {
            setLoading(false)
        }
    }

    const openUpdateQuota = (u) => {
        const mb = Math.round((u.quotaBytes || 524288000) / (1024 * 1024))
        setForm(prev => ({ ...prev, quotaMB: mb }))
        setModal(prev => ({ ...prev, updateQuota: true, targetUser: u }))
    }
    async function submitUpdateQuota() {
        const bytes = parseInt(form.quotaMB) * 1024 * 1024
        if (isNaN(bytes) || bytes < 0) {
            setModal(prev => ({ ...prev, error: 'Please enter a valid number' })); return
        }
        setModal(prev => ({ ...prev, loading: true, error: '' }))
        try {
            const { data } = await api.put(`/admin/users/${modal.targetUser._id}/quota`, { quotaBytes: bytes })
            setUsers(prev => prev.map(u => u._id === modal.targetUser._id ? { ...u, quotaBytes: data.quotaBytes } : u))
            toast.success("Quota updated")
            closeModals()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update quota'
            setModal(prev => ({ ...prev, error: msg, loading: false }))
            toast.error(msg)
        }
    }

    function formatBytes(bytes) {
        if (!bytes || bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    function formatDate(d) {
        if (!d) return '—'
        return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    }
    
    const handleLogout = () => {
        logout()
        navigate('/login')
    }

    useEffect(() => {
        if (view === 'users') fetchUsers()
        else fetchWorkspaces()
    }, [view])

    return (
        <div className="admin-app">
            {/* Top Bar */}
            <header className="fm-topbar" style={{ position: 'relative' }}>
                <div className="fm-topbar-left">
                    <div className="fm-logo">
                        <ImageIcon size={18} /> TarcinCDN
                    </div>
                    <span className="admin-badge"><Shield size={12} /> Admin Panel</span>
                </div>

                {/* Center Mode Indicator */}
                <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', zIndex: 70 }}>
                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '6px', 
                        color: roleDisplay.color, 
                        background: roleDisplay.bg,
                        padding: '3px 14px',
                        borderRadius: '20px',
                        fontSize: '12px', 
                        fontWeight: 700,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                        whiteSpace: 'nowrap'
                    }}>
                        <roleDisplay.icon size={14} /> {roleDisplay.label}
                    </div>
                </div>

                <div className="fm-topbar-right">
                    <button className="admin-back-btn" onClick={() => navigate('/dashboard')}>
                        <LayoutGrid size={13} /> Dashboard
                    </button>
                    <div className="fm-user">
                        <div className="fm-avatar">{currentUser?.username?.[0]?.toUpperCase()}</div>
                        <span className="fm-username">{currentUser?.username}</span>
                    </div>
                    <button className="btn-logout-top" onClick={handleLogout}><LogOut size={13} /> Sign Out</button>
                </div>
            </header>

            {/* Body */}
            <div className="admin-body">
                {/* Stats Bar */}
                <div className="admin-stats">
                    <div className="admin-stat-card">
                        <Users size={18} className="admin-stat-icon" />
                        <div>
                            <div className="admin-stat-value">{users.length}</div>
                            <div className="admin-stat-label">Total Users</div>
                        </div>
                    </div>
                    <div className="admin-stat-card">
                        <HardDrive size={18} className="admin-stat-icon admin-stat-icon--blue" />
                        <div>
                            <div className="admin-stat-value">{workspaces.length}</div>
                            <div className="admin-stat-label">Workspaces</div>
                        </div>
                    </div>
                    <div className="admin-stat-card" title="Total content stored in workspaces">
                        <Database size={18} className="admin-stat-icon admin-stat-icon--green" />
                        <div>
                            <div className="admin-stat-value">{formatBytes(totalWorkspaceStorage)}</div>
                            <div className="admin-stat-label">WS Storage</div>
                        </div>
                    </div>
                    <div className="admin-stat-card">
                        <File size={18} className="admin-stat-icon admin-stat-icon--amber" />
                        <div>
                            <div className="admin-stat-value">{totalFiles}</div>
                            <div className="admin-stat-label">Total Files</div>
                        </div>
                    </div>
                </div>

                {/* View Switcher Tabs */}
                <div className="admin-tabs" style={{ display: 'flex', gap: '5px', marginBottom: '20px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
                    <button 
                        className={`fm-btn ${view === 'users' ? 'fm-btn-primary' : 'fm-btn-ghost'}`}
                        onClick={() => setView('users')}
                        style={{ height: '36px', borderRadius: '8px' }}
                    >
                        <Users size={14} /> User Management
                    </button>
                    <button 
                        className={`fm-btn ${view === 'workspaces' ? 'fm-btn-primary' : 'fm-btn-ghost'}`}
                        onClick={() => setView('workspaces')}
                        style={{ height: '36px', borderRadius: '8px' }}
                    >
                        <HardDrive size={14} /> Workspace Management
                    </button>
                </div>

                {/* Toolbar */}
                <div className="admin-toolbar">
                    <h2 className="admin-title">
                        {view === 'users' ? <><Users size={16} /> User Management</> : <><HardDrive size={16} /> Workspace Management</>}
                    </h2>
                    {view === 'users' && (
                        <button className="fm-btn fm-btn-primary" onClick={openCreateUser}>
                            <UserPlus size={14} /> New User
                        </button>
                    )}
                </div>

                {/* Content Area */}
                <div className="admin-table-wrap">
                    {loading ? (
                        <div className="admin-loading">
                            <Loader2 size={22} className="spin" /> Loading data...
                        </div>
                    ) : error ? (
                        <div className="admin-error"><AlertCircle size={14} /> {error}</div>
                    ) : view === 'users' ? (
                        <table className="fm-table admin-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Email</th>
                                    <th>Role</th>
                                    <th>Files</th>
                                    <th>Storage Usage</th>
                                    <th>Joined</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(u => (
                                    <tr key={u._id} className="fm-table-row">
                                        <td className="fm-name-cell">
                                            <div className="admin-avatar-sm">{u.username[0].toUpperCase()}</div>
                                            <span style={{ fontWeight: 600 }}>{u.username}</span>
                                            {u.userId === currentUser?.userId && <span className="admin-you-badge">you</span>}
                                        </td>
                                        <td style={{ color: 'var(--text-muted)', fontSize: '13px' }}>{u.email}</td>
                                        <td>
                                            <span className={`admin-role-badge ${u.role === 'admin' ? 'admin' : 'user'}`}>
                                                {u.role === 'admin' ? <Shield size={10} /> : <User size={10} />}
                                                {u.role}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="fm-badge">{u.fileCount || 0}</span>
                                        </td>
                                        <td>
                                            <div className="admin-storage-cell">
                                                <div className="admin-storage-info">
                                                    <span>{formatBytes(u.usedBytes || 0)}</span>
                                                    <span className="separator">/</span>
                                                    <span>{formatBytes(u.quotaBytes || 524288000)}</span>
                                                </div>
                                                <div className="admin-progress-bar">
                                                    <div 
                                                        className={`admin-progress-fill ${((u.usedBytes || 0) / (u.quotaBytes || 524288000)) > 0.9 ? 'danger' : ''}`}
                                                        style={{ width: `${Math.min(100, ((u.usedBytes || 0) / (u.quotaBytes || 524288000)) * 100)}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{formatDate(u.createdAt)}</td>
                                        <td className="fm-actions-cell">
                                            <button className="fm-icon-btn" title="Set Storage Quota" onClick={() => openUpdateQuota(u)}>
                                                <HardDrive size={13} />
                                            </button>
                                            <button className="fm-icon-btn" title="Reset 2FA Security" onClick={() => handleReset2FA(u)}>
                                                <ShieldAlert size={13} />
                                            </button>
                                            <button className="fm-icon-btn" title="Reset Password" onClick={() => openResetPassword(u)}>
                                                <KeyRound size={13} />
                                            </button>
                                            <button className="fm-icon-btn danger" title="Delete User"
                                                disabled={u.userId === currentUser?.userId}
                                                onClick={() => openDeleteUser(u)}>
                                                <Trash2 size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table className="fm-table admin-table">
                            <thead>
                                <tr>
                                    <th>Workspace Name</th>
                                    <th>Members</th>
                                    <th>Files</th>
                                    <th>Total Storage</th>
                                    <th>Created On</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {workspaces.length === 0 ? (
                                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>No workspaces found.</td></tr>
                                ) : (
                                    workspaces.map(ws => (
                                        <tr key={ws._id} className="fm-table-row">
                                            <td className="fm-name-cell">
                                                <div className="admin-avatar-sm" style={{ background: '#f3f4f6', color: '#374151' }}><HardDrive size={14} /></div>
                                                <span style={{ fontWeight: 600 }}>{ws.name}</span>
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                    <span className="fm-badge" style={{ alignSelf: 'flex-start' }}>{ws.members?.length || 0} members</span>
                                                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                                        Owner: {ws.members?.find(m => m.role === 'Owner')?.user?.username || 'Unknown'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="fm-badge">{ws.fileCount || 0}</span>
                                            </td>
                                            <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                                                {formatBytes(ws.totalSize || 0)}
                                            </td>
                                            <td style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{formatDate(ws.createdAt)}</td>
                                            <td className="fm-actions-cell">
                                                <button className="fm-icon-btn danger" title="Global Delete Workspace" onClick={() => openDeleteWorkspace(ws)}>
                                                    <Trash2 size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* ===== Create User Modal ===== */}
            {modal.createUser && (
                <div className="fm-modal-overlay" onClick={closeModals}>
                    <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="fm-modal-titlebar"><UserPlus size={16} /><h3>Create New User</h3></div>
                        <div className="fm-modal-body">
                            <div className="form-group">
                                <label>Username</label>
                                <div className="input-wrap">
                                    <span className="input-icon"><User size={13} /></span>
                                    <input name="username" value={form.username} onChange={handleInputChange} className="fm-modal-input" style={{ paddingLeft: '32px' }} placeholder="username" />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Email</label>
                                <div className="input-wrap">
                                    <span className="input-icon"><Mail size={13} /></span>
                                    <input name="email" value={form.email} onChange={handleInputChange} className="fm-modal-input" style={{ paddingLeft: '32px' }} type="email" placeholder="user@example.com" />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Password</label>
                                <div className="input-wrap">
                                    <span className="input-icon"><Lock size={13} /></span>
                                    <input name="password" value={form.password} onChange={handleInputChange} className="fm-modal-input" style={{ paddingLeft: '32px' }} type="password" placeholder="min 6 characters" />
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Role</label>
                                <select name="role" value={form.role} onChange={handleInputChange} className="fm-modal-input">
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
                        </div>
                        <div className="fm-modal-footer">
                            <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
                            <button className="fm-btn fm-btn-primary" onClick={submitCreateUser} disabled={modal.loading}>
                                {modal.loading && <Loader2 size={13} className="spin" />} Create User
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Reset Password Modal ===== */}
            {modal.resetPassword && (
                <div className="fm-modal-overlay" onClick={closeModals}>
                    <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="fm-modal-titlebar"><KeyRound size={16} /><h3>Reset Password — {modal.targetUser?.username}</h3></div>
                        <div className="fm-modal-body">
                            <div className="input-wrap">
                                <span className="input-icon"><Lock size={13} /></span>
                                <input name="newPassword" value={form.newPassword} onChange={handleInputChange} className="fm-modal-input" style={{ paddingLeft: '32px' }} type="password" placeholder="New password (min 6 chars)" onKeyDown={(e) => e.key === 'Enter' && submitResetPassword()} autoFocus />
                            </div>
                            {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
                        </div>
                        <div className="fm-modal-footer">
                            <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
                            <button className="fm-btn fm-btn-primary" onClick={submitResetPassword} disabled={modal.loading}>
                                {modal.loading && <Loader2 size={13} className="spin" />} Reset
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Update Quota Modal ===== */}
            {modal.updateQuota && (
                <div className="fm-modal-overlay" onClick={closeModals}>
                    <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="fm-modal-titlebar"><HardDrive size={16} /><h3>Set Storage Quota — {modal.targetUser?.username}</h3></div>
                        <div className="fm-modal-body">
                            <p className="fm-modal-sub" style={{ marginBottom: '15px' }}>
                                Current usage: <strong>{formatBytes(modal.targetUser?.usedBytes || 0)}</strong>
                            </p>
                            <div className="form-group">
                                <label>Quota (in MB)</label>
                                <div className="input-wrap">
                                    <span className="input-icon"><HardDrive size={13} /></span>
                                    <input type="number" name="quotaMB" value={form.quotaMB} onChange={handleInputChange} className="fm-modal-input" style={{ paddingLeft: '32px' }} placeholder="e.g. 500" autoFocus onKeyDown={(e) => e.key === 'Enter' && submitUpdateQuota()} />
                                </div>
                                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
                                    {form.quotaMB >= 1024 ? `Equivalent to ${(form.quotaMB / 1024).toFixed(2)} GB` : `${form.quotaMB} Megabytes`}
                                </p>
                            </div>
                            {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
                        </div>
                        <div className="fm-modal-footer">
                            <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
                            <button className="fm-btn fm-btn-primary" onClick={submitUpdateQuota} disabled={modal.loading}>
                                {modal.loading && <Loader2 size={13} className="spin" />} Save Quota
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default AdminView
