import React, { useState, useEffect } from 'react'
import { useWorkspaceStore } from '../stores/useWorkspaceStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import { useAuthStore } from '../stores/useAuthStore'
import { useConfirmStore } from '../stores/useConfirmStore'
import {
    Users, Settings, X, Plus, Shield, ShieldAlert, Trash2,
    Loader2, AlertCircle, Pencil, LogOut, Check
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

export default function WorkspaceSettingsModal({ onClose }) {
    const workspaceStore = useWorkspaceStore()
    const explorerStore = useExplorerStore()
    const authStore = useAuthStore()
    const { ask } = useConfirmStore()
    const navigate = useNavigate()
    const workspace = workspaceStore.currentWorkspace

    // Tab
    const [activeTab, setActiveTab] = useState('general')

    // Invite form
    const [inviteEmail, setInviteEmail] = useState('')
    const [inviteRole, setInviteRole] = useState('Viewer')
    const [inviteLoading, setInviteLoading] = useState(false)
    const [inviteError, setInviteError] = useState('')

    // Rename
    const [renameValue, setRenameValue] = useState(workspace?.name || '')
    const [renameLoading, setRenameLoading] = useState(false)
    const [dangerLoading, setDangerLoading] = useState(false)

    // Fetch populated member details (name + email) when the modal opens
    // Must be before any early return to satisfy React rules of hooks
    useEffect(() => {
        if (workspace?._id) {
            workspaceStore.fetchWorkspaceDetails(workspace._id).catch(() => {})
        }
    }, [workspace?._id]) // eslint-disable-line react-hooks/exhaustive-deps

    if (!workspace) return null

    const myRole = workspace.members.find(m => m.userId === authStore.user?.userId)?.role
    const isAdmin = myRole === 'Owner' || myRole === 'Admin'
    const isOwner = myRole === 'Owner'

    // ── Invite ──────────────────────────────────────────────────────────────────
    const handleInvite = async () => {
        if (!inviteEmail.trim()) return
        setInviteLoading(true)
        setInviteError('')
        try {
            await workspaceStore.inviteUser(workspace._id, inviteEmail, inviteRole)
            toast.success('User invited successfully')
            setInviteEmail('')
        } catch (err) {
            setInviteError(err.response?.data?.message || 'Failed to invite user')
        } finally {
            setInviteLoading(false)
        }
    }

    // ── Remove member ────────────────────────────────────────────────────────────
    const handleRemove = async (member) => {
        const confirmed = await ask({
            title: 'Remove Member?',
            message: `Are you sure you want to remove ${member.user?.username || member.userId} from this workspace?`,
            confirmText: 'Remove Member',
            isDanger: true
        })
        if (!confirmed) return

        try {
            await workspaceStore.removeUser(workspace._id, member.userId)
            toast.success('User removed')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to remove user')
        }
    }

    // ── Role change ──────────────────────────────────────────────────────────────
    const handleRoleChange = async (userId, newRole) => {
        try {
            await workspaceStore.updateUserRole(workspace._id, userId, newRole)
            toast.success(`Role updated to ${newRole}`)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update role')
        }
    }

    // ── Rename ───────────────────────────────────────────────────────────────────
    const handleRename = async () => {
        if (!renameValue.trim() || renameValue.trim() === workspace.name) return
        setRenameLoading(true)
        try {
            await workspaceStore.renameWorkspace(workspace._id, renameValue)
            toast.success('Workspace renamed')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to rename workspace')
        } finally {
            setRenameLoading(false)
        }
    }

    // ── Leave ────────────────────────────────────────────────────────────────────
    const handleLeave = async () => {
        const confirmed = await ask({
            title: 'Leave Workspace?',
            message: `Are you sure you want to leave "${workspace.name}"? You will lose access to all its files.`,
            confirmText: 'Leave Workspace',
            isDanger: true
        })
        if (!confirmed) return

        setDangerLoading(true)
        try {
            await workspaceStore.leaveWorkspace(workspace._id)
            await explorerStore.navigateTo(null, null)
            navigate('/dashboard')
            toast.success('You have left the workspace')
            onClose()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to leave workspace')
        } finally {
            setDangerLoading(false)
        }
    }

    // ── Delete ───────────────────────────────────────────────────────────────────
    const handleDelete = async () => {
        const confirmed = await ask({
            title: 'Delete Workspace?',
            message: `Are you sure you want to permanently delete "${workspace.name}" and ALL its files? This action cannot be undone.`,
            confirmText: 'Delete Permanently',
            isDanger: true
        })
        if (!confirmed) return

        setDangerLoading(true)
        try {
            await workspaceStore.deleteWorkspace(workspace._id)
            await explorerStore.navigateTo(null, null)
            navigate('/dashboard')
            toast.success('Workspace deleted')
            onClose()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete workspace')
        } finally {
            setDangerLoading(false)
        }
    }

    return (
        <div className="fm-modal-overlay" onClick={onClose}>
            <div
                className="fm-modal"
                style={{ width: '520px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Title bar */}
                <div className="fm-modal-titlebar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Settings size={16} />
                        <h3 style={{ margin: 0 }}>Workspace Settings: {workspace.name}</h3>
                    </div>
                    <button className="fm-icon-btn" onClick={onClose}><X size={16} /></button>
                </div>

                {/* Tab bar */}
                <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', padding: '0 20px' }}>
                    {['general', 'members'].map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            style={{
                                padding: '10px 16px',
                                fontWeight: activeTab === tab ? 600 : 400,
                                color: activeTab === tab ? 'var(--primary)' : 'var(--text-muted)',
                                borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent',
                                background: 'none', border: 'none', cursor: 'pointer',
                                textTransform: 'capitalize', fontSize: '13px',
                                display: 'flex', alignItems: 'center', gap: '6px',
                                marginBottom: '-1px',
                            }}
                        >
                            {tab === 'general' ? <Settings size={13}/> : <Users size={13}/>}
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </button>
                    ))}
                </div>

                {/* Scrollable body */}
                <div className="fm-modal-body" style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>

                    {/* ════════════ GENERAL TAB ════════════ */}
                    {activeTab === 'general' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                            {/* Rename section */}
                            {isAdmin && (
                                <div style={{
                                    padding: '15px', backgroundColor: 'var(--bg)',
                                    border: '1px solid var(--border)', borderRadius: '8px'
                                }}>
                                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px', fontSize: '13px' }}>
                                        <Pencil size={13}/> Workspace Name
                                    </h4>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <input
                                            id="ws-rename-input"
                                            className="fm-modal-input"
                                            value={renameValue}
                                            onChange={(e) => setRenameValue(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                                            style={{ flex: 1 }}
                                        />
                                        <button
                                            id="ws-rename-btn"
                                            className="fm-btn fm-btn-primary"
                                            onClick={handleRename}
                                            disabled={renameLoading || !renameValue.trim() || renameValue.trim() === workspace.name}
                                            style={{ minWidth: '72px' }}
                                        >
                                            {renameLoading
                                                ? <Loader2 size={14} className="spin" />
                                                : <><Check size={13} style={{ marginRight: 4 }}/>Save</>
                                            }
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Danger Zone */}
                            <div style={{
                                padding: '15px', backgroundColor: 'var(--bg)',
                                border: '1px solid #f87171', borderRadius: '8px'
                            }}>
                                <h4 style={{ color: '#f87171', fontSize: '13px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <ShieldAlert size={14}/> Danger Zone
                                </h4>

                                {/* Leave */}
                                <div style={{ marginBottom: '12px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                                        <div>
                                            <p style={{ fontWeight: 500, fontSize: '13px', margin: 0 }}>Leave Workspace</p>
                                            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                                                Remove yourself from this workspace.
                                            </p>
                                        </div>
                                        <button
                                            id="ws-leave-btn"
                                            className="fm-btn"
                                            onClick={handleLeave}
                                            disabled={dangerLoading}
                                            style={{ background: '#f87171', color: '#fff', whiteSpace: 'nowrap', border: 'none' }}
                                        >
                                            {dangerLoading ? <Loader2 size={13} className="spin"/> : <><LogOut size={13} style={{ marginRight: 4 }}/> Leave</>}
                                        </button>
                                    </div>
                                </div>

                                {/* Delete (Owner only) */}
                                {isOwner && (
                                    <div style={{ borderTop: '1px solid rgba(248,113,113,0.3)', paddingTop: '12px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                                            <div>
                                                <p style={{ fontWeight: 500, fontSize: '13px', margin: 0 }}>Delete Workspace</p>
                                                <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                                                    Permanently delete this workspace and <strong>all assets</strong>.
                                                </p>
                                            </div>
                                            <button
                                                id="ws-delete-btn"
                                                className="fm-btn"
                                                onClick={handleDelete}
                                                disabled={dangerLoading}
                                                style={{ background: '#dc2626', color: '#fff', whiteSpace: 'nowrap', border: 'none' }}
                                            >
                                                {dangerLoading ? <Loader2 size={13} className="spin"/> : <><Trash2 size={13} style={{ marginRight: 4 }}/> Delete</>}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ════════════ MEMBERS TAB ════════════ */}
                    {activeTab === 'members' && (
                        <div>
                            {isAdmin && (
                                <div style={{
                                    marginBottom: '25px', padding: '15px',
                                    backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px'
                                }}>
                                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                                        <Plus size={14}/> Invite new member
                                    </h4>
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        <input
                                            id="ws-invite-email"
                                            className="fm-modal-input"
                                            placeholder="User email"
                                            value={inviteEmail}
                                            onChange={(e) => setInviteEmail(e.target.value)}
                                            style={{ flex: 1 }}
                                        />
                                        <select
                                            id="ws-invite-role"
                                            className="fm-modal-input"
                                            value={inviteRole}
                                            onChange={(e) => setInviteRole(e.target.value)}
                                            style={{ width: '100px' }}
                                        >
                                            <option value="Admin">Admin</option>
                                            <option value="Member">Member</option>
                                            <option value="Viewer">Viewer</option>
                                        </select>
                                        <button
                                            id="ws-invite-btn"
                                            className="fm-btn fm-btn-primary"
                                            onClick={handleInvite}
                                            disabled={inviteLoading}
                                        >
                                            {inviteLoading ? <Loader2 size={14} className="spin" /> : 'Invite'}
                                        </button>
                                    </div>
                                    {inviteError && (
                                        <p className="fm-modal-error" style={{ marginTop: '5px' }}>
                                            <AlertCircle size={12}/>{inviteError}
                                        </p>
                                    )}
                                </div>
                            )}

                            <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                                <Users size={14}/> Members ({workspace.members.length})
                            </h4>
                            <div className="fm-listview" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                {workspace.members.map((member) => (
                                    <div key={member.userId} className="fm-listview-item" style={{ padding: '8px 12px' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                            <span style={{ fontWeight: 500 }}>
                                                {member.user?.username || member.user?.email || member.userId}
                                            </span>
                                            {member.user?.email && (
                                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{member.user.email}</span>
                                            )}
                                        </div>
                                        <div className="fm-listview-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: 'auto' }}>
                                            {isAdmin && member.role !== 'Owner' && member.userId !== authStore.user?.userId ? (
                                                <>
                                                    <select
                                                        className="fm-modal-input"
                                                        value={member.role}
                                                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                                                        style={{ padding: '2px 6px', height: '24px', fontSize: '12px' }}
                                                    >
                                                        <option value="Admin">Admin</option>
                                                        <option value="Member">Member</option>
                                                        <option value="Viewer">Viewer</option>
                                                    </select>
                                                    <button
                                                        className="fm-icon-btn danger"
                                                        onClick={() => handleRemove(member)}
                                                        title="Remove Member"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </>
                                            ) : (
                                                <span className="fm-badge">{member.role}</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
