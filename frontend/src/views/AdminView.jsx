import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import api from '../api/axios'
import toast from 'react-hot-toast'
import {
  ImageIcon, LogOut, Shield, Users, User, UserCheck, UserPlus, LayoutGrid,
  Loader2, AlertCircle, Trash2, KeyRound, Mail, Lock, HardDrive, File, RefreshCw
} from 'lucide-react'

const AdminView = () => {
    const navigate = useNavigate()
    const authStore = useAuthStore()
    const currentUser = authStore.user
    const logout = authStore.logout

    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const totalFiles = useMemo(() => users.reduce((a, u) => a + (u.fileCount || 0), 0), [users])

    const [modal, setModal] = useState({
        createUser: false, resetPassword: false, deleteUser: false, updateQuota: false,
        targetUser: null, error: '', loading: false,
    })
    const [form, setForm] = useState({ username: '', email: '', password: '', role: 'user', newPassword: '', quotaMB: 500 })

    const handleInputChange = (e) => {
        const { name, value } = e.target
        setForm(prev => ({ ...prev, [name]: value }))
    }

    const closeModals = () => {
        setModal({
            createUser: false, resetPassword: false, deleteUser: false, updateQuota: false,
            targetUser: null, error: '', loading: false,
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

    const openDeleteUser = (u) => setModal(prev => ({ ...prev, deleteUser: true, targetUser: u }))
    async function submitDeleteUser() {
        setModal(prev => ({ ...prev, loading: true, error: '' }))
        try {
            await api.delete(`/admin/users/${modal.targetUser._id}`)
            setUsers(prev => prev.filter(u => u._id !== modal.targetUser._id))
            toast.success("User deleted")
            closeModals()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to delete user'
            setModal(prev => ({ ...prev, error: msg, loading: false }))
            toast.error(msg)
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
            if (currentUser?.userId === modal.targetUser.userId) {
                authStore.fetchMe()
            }
            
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
        fetchUsers()
    }, [])

    return (
        <div className="admin-app">
            {/* Top Bar */}
            <header className="fm-topbar">
                <div className="fm-topbar-left">
                    <div className="fm-logo">
                        <ImageIcon size={18} /> TarcinCDN
                    </div>
                    <span className="admin-badge"><Shield size={12} /> Admin Panel</span>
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
                        <UserCheck size={18} className="admin-stat-icon admin-stat-icon--green" />
                        <div>
                            <div className="admin-stat-value">{users.filter(u => u.role === 'admin').length}</div>
                            <div className="admin-stat-label">Admins</div>
                        </div>
                    </div>
                    <div className="admin-stat-card">
                        <User size={18} className="admin-stat-icon admin-stat-icon--blue" />
                        <div>
                            <div className="admin-stat-value">{users.filter(u => u.role === 'user').length}</div>
                            <div className="admin-stat-label">Regular Users</div>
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

                {/* Toolbar */}
                <div className="admin-toolbar">
                    <h2 className="admin-title"><Users size={16} /> User Management</h2>
                    <button className="fm-btn fm-btn-primary" onClick={openCreateUser}>
                        <UserPlus size={14} /> New User
                    </button>
                </div>

                {/* User Table */}
                <div className="admin-table-wrap">
                    {loading ? (
                        <div className="admin-loading">
                            <Loader2 size={22} className="spin" /> Loading users...
                        </div>
                    ) : error ? (
                        <div className="admin-error"><AlertCircle size={14} /> {error}</div>
                    ) : (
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

            {/* ===== Delete Confirm Modal ===== */}
            {modal.deleteUser && (
                <div className="fm-modal-overlay" onClick={closeModals}>
                    <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="fm-modal-titlebar danger"><Trash2 size={16} /><h3>Delete User</h3></div>
                        <div className="fm-modal-body">
                            <p className="fm-modal-sub">
                                Permanently delete <strong>{modal.targetUser?.username}</strong>?<br/>
                                This will remove their account, <strong>all {modal.targetUser?.fileCount || 0} file(s)</strong>, and their upload folder.
                            </p>
                            {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
                        </div>
                        <div className="fm-modal-footer">
                            <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
                            <button className="fm-btn fm-btn-danger" onClick={submitDeleteUser} disabled={modal.loading}>
                                {modal.loading && <Loader2 size={13} className="spin" />} Delete Permanently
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
