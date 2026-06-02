"use client"
import SettingsIcon from '@mui/icons-material/Settings';
import GroupIcon from '@mui/icons-material/Group';
import AddIcon from '@mui/icons-material/Add';
import WorkIcon from '@mui/icons-material/Work';
import CloseIcon from '@mui/icons-material/Close';
import ErrorIcon from '@mui/icons-material/Error';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import ShieldIcon from '@mui/icons-material/Shield';
import LogoutIcon from '@mui/icons-material/Logout';
import DeleteIcon from '@mui/icons-material/Delete';

import React, { useState, useEffect } from 'react'
import { useWorkspaceStore } from '../stores/useWorkspaceStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import { useAuthStore } from '../stores/useAuthStore'
import { useConfirmStore } from '../stores/useConfirmStore'

import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'

const MODAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&display=swap');
  .ws-overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.5); z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 16px; backdrop-filter: blur(4px); }
  .ws-modal { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 20px; width: 440px; max-width: 100%; box-shadow: 0 24px 60px rgba(15,23,42,0.15); animation: wsIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; display: flex; flex-direction: column; overflow: hidden; }
  @keyframes wsIn { from { opacity: 0; transform: scale(0.96) translateY(24px); } to { opacity: 1; transform: none; } }
  .ws-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
  .ws-modal-title { display: flex; align-items: center; gap: 9px; font-size: 15px; font-weight: 700; color: #1e293b; }
  .ws-close-btn { width: 30px; height: 30px; border-radius: 7px; background: #f0f5ff; border: none; color: #64748b; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.15s; }
  .ws-close-btn:hover { background: #fef2f2; color: #dc2626; }
  .ws-tabs { display: flex; gap: 2px; padding: 10px 22px 0; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
  .ws-tab { padding: 9px 16px; font-size: 13px; font-weight: 600; color: #64748b; background: none; border: none; border-bottom: 2px solid transparent; cursor: pointer; font-family: 'Roboto', inherit; display: flex; align-items: center; gap: 6px; margin-bottom: -1px; transition: all 0.15s; }
  .ws-tab:hover { color: #1e293b; }
  .ws-tab.active { color: #2563eb; border-bottom-color: #2563eb; }
  .ws-body { flex: 1; overflow-y: auto; padding: 22px; display: flex; flex-direction: column; gap: 18px; }
  .ws-body::-webkit-scrollbar { width: 4px; }
  .ws-body::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 2px; }
  .ws-section { background: #f8faff; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .ws-section-title { font-size: 13px; font-weight: 700; color: #64748b; display: flex; align-items: center; gap: 7px; }
  .ws-input { width: 100%; padding: 10px 14px; background: #ffffff; border: 1.5px solid #e2e8f0; color: #0f172a; border-radius: 9px; font-size: 14px; font-family: 'Roboto', inherit; outline: none; transition: border-color 0.15s; }
  .ws-input:focus { border-color: #2563eb; background: #fff; }
  .ws-input::placeholder { color: #94a3b8; }
  .ws-select { width: 100%; padding: 9px 14px; background: #ffffff; border: 1.5px solid #e2e8f0; color: #0f172a; border-radius: 9px; font-size: 13px; font-family: 'Roboto', inherit; outline: none; cursor: pointer; }
  .ws-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 20px; border-radius: 9px; font-size: 13.5px; font-weight: 700; cursor: pointer; border: none; font-family: 'Roboto', inherit; transition: all 0.15s; }
  .ws-btn-primary { background: #2563eb; color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,0.25); }
  .ws-btn-primary:hover { background: #1d4ed8; }
  .ws-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  .ws-btn-ghost { background: #f0f5ff; color: #64748b; border: 1.5px solid #e2e8f0; }
  .ws-btn-ghost:hover { background: #e2e8f0; color: #1e293b; }
  .ws-btn-danger { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
  .ws-btn-danger:hover { background: #dc2626; color: #fff; }
  .ws-row { display: flex; gap: 8px; align-items: flex-start; }
  .ws-error { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: #dc2626; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 9px 12px; }
  .ws-member-list { display: flex; flex-direction: column; gap: 4px; max-height: 240px; overflow-y: auto; }
  .ws-member { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: #f8faff; border-radius: 8px; border: 1px solid #e2e8f0; }
  .ws-member-avatar { width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, #1d4ed8, #2563eb); color: #fff; font-weight: 800; font-size: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .ws-member-info { flex: 1; min-width: 0; }
  .ws-member-name { font-size: 13px; font-weight: 600; color: #1e293b; }
  .ws-member-email { font-size: 11.5px; color: #64748b; }
  .ws-badge { background: #f0f6ff; color: #2563eb; font-size: 10.5px; font-weight: 700; padding: 3px 9px; border-radius: 6px; }
  .ws-badge.owner { background: #fffbeb; color: #d97706; }
  .ws-icon-btn { width: 28px; height: 28px; border-radius: 7px; background: #f0f5ff; border: none; color: #64748b; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.15s; flex-shrink: 0; }
  .ws-icon-btn:hover { background: #fef2f2; color: #dc2626; }
  .ws-danger-zone { background: #fff; border: 1.5px solid #fecaca; border-radius: 12px; padding: 16px; }
  .ws-danger-title { font-size: 12.5px; font-weight: 700; color: #dc2626; display: flex; align-items: center; gap: 7px; margin-bottom: 14px; }
  .ws-danger-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; border-top: 1px solid #fee2e2; }
  .ws-danger-row:first-of-type { border-top: none; padding-top: 0; }
  .ws-danger-label { font-size: 13px; font-weight: 600; color: #1e293b; }
  .ws-danger-sub { font-size: 11.5px; color: #64748b; margin-top: 2px; }
  .spin { animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
`

export default function WorkspaceSettingsModal({ onClose }) {
  const workspaceStore = useWorkspaceStore()
  const explorerStore = useExplorerStore()
  const authStore = useAuthStore()
  const { ask } = useConfirmStore()
  const router = useRouter()
  const workspace = workspaceStore.currentWorkspace

  // If no workspace, default to 'create' tab
  const [activeTab, setActiveTab] = useState(workspace ? 'general' : 'create')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Viewer')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [renameValue, setRenameValue] = useState(workspace?.name || '')
  const [renameLoading, setRenameLoading] = useState(false)
  const [dangerLoading, setDangerLoading] = useState(false)

  // Create workspace state
  const [createName, setCreateName] = useState('')
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState('')

  useEffect(() => {
    if (workspace?._id) {
      workspaceStore.fetchWorkspaceDetails(workspace._id).catch(() => {})
    }
  }, [workspace?._id])

  const myRole = workspace?.members?.find(m => m.userId === authStore.user?.userId)?.role
  const isAdmin = myRole === 'Owner' || myRole === 'Admin'
  const isOwner = myRole === 'Owner'

  const handleCreateWorkspace = async () => {
    if (!createName.trim()) { setCreateError('Please enter a workspace name'); return }
    setCreateLoading(true); setCreateError('')
    try {
      await workspaceStore.createWorkspace(createName.trim())
      toast.success(`Workspace "${createName}" created!`)
      setCreateName('')
      onClose()
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to create workspace')
    } finally {
      setCreateLoading(false)
    }
  }

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return
    setInviteLoading(true); setInviteError('')
    try {
      await workspaceStore.inviteUser(workspace._id, inviteEmail, inviteRole)
      toast.success('User invited successfully'); setInviteEmail('')
    } catch (err) { setInviteError(err.response?.data?.message || 'Failed to invite user') }
    finally { setInviteLoading(false) }
  }

  const handleRemove = async (member) => {
    const confirmed = await ask({ title: 'Remove Member?', message: `Remove ${member.user?.username || member.userId}?`, confirmText: 'Remove', isDanger: true })
    if (!confirmed) return
    try { await workspaceStore.removeUser(workspace._id, member.userId); toast.success('Removed') }
    catch (err) { toast.error(err.response?.data?.message || 'Failed') }
  }

  const handleRoleChange = async (userId, newRole) => {
    try { await workspaceStore.updateUserRole(workspace._id, userId, newRole); toast.success(`Role updated to ${newRole}`) }
    catch (err) { toast.error(err.response?.data?.message || 'Failed') }
  }

  const handleRename = async () => {
    if (!renameValue.trim() || renameValue.trim() === workspace.name) return
    setRenameLoading(true)
    try { await workspaceStore.renameWorkspace(workspace._id, renameValue); toast.success('Workspace renamed') }
    catch (err) { toast.error(err.response?.data?.message || 'Failed') }
    finally { setRenameLoading(false) }
  }

  const handleLeave = async () => {
    const confirmed = await ask({ title: 'Leave Workspace?', message: `Leave "${workspace.name}"?`, confirmText: 'Leave', isDanger: true })
    if (!confirmed) return
    setDangerLoading(true)
    try {
      await workspaceStore.leaveWorkspace(workspace._id)
      await explorerStore.navigateTo(null, null); router.push('/dashboard')
      toast.success('Left workspace'); onClose()
    } catch (err) { toast.error(err.response?.data?.message || 'Failed') }
    finally { setDangerLoading(false) }
  }

  const handleDelete = async () => {
    const confirmed = await ask({ title: 'Delete Workspace?', message: `Permanently delete "${workspace.name}" and ALL its files?`, confirmText: 'Delete Permanently', isDanger: true })
    if (!confirmed) return
    setDangerLoading(true)
    try {
      await workspaceStore.deleteWorkspace(workspace._id)
      await explorerStore.navigateTo(null, null); router.push('/dashboard')
      toast.success('Workspace deleted'); onClose()
    } catch (err) { toast.error(err.response?.data?.message || 'Failed') }
    finally { setDangerLoading(false) }
  }

  const tabs = workspace
    ? [{ id: 'general', label: 'General', icon: <SettingsIcon sx={{ fontSize: 13 }} /> }, { id: 'members', label: 'Members', icon: <GroupIcon sx={{ fontSize: 13 }} /> }, { id: 'create', label: 'New Workspace', icon: <AddIcon sx={{ fontSize: 13 }} /> }]
    : [{ id: 'create', label: 'Create Workspace', icon: <AddIcon sx={{ fontSize: 13 }} /> }]

  return (
    <>
      <style>{MODAL_CSS}</style>
      <div className="ws-overlay" onClick={onClose}>
        <div className="ws-modal" onClick={e => e.stopPropagation()}>
          {/* Head */}
          <div className="ws-modal-head">
            <div className="ws-modal-title">
              <WorkIcon sx={{ fontSize: 16, color: '#5c9eff' }} />
              {workspace ? `${workspace.name}` : 'Workspace Management'}
            </div>
            <button className="ws-close-btn" onClick={onClose}><CloseIcon sx={{ fontSize: 16 }} /></button>
          </div>

          {/* Tabs */}
          <div className="ws-tabs">
            {tabs.map(t => (
              <button key={t.id} className={`ws-tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="ws-body">

            {/* ── CREATE TAB ── */}
            {activeTab === 'create' && (
              <div className="ws-section">
                <div className="ws-section-title"><AddIcon sx={{ fontSize: 14, color: '#5c9eff' }} /> Create New Workspace</div>
                <p style={{ fontSize: '13px', color: '#4b6492', margin: 0 }}>
                  Workspaces let you collaborate with your team. Give it a clear name.
                </p>
                <div className="ws-row">
                  <input
                    className="ws-input"
                    value={createName}
                    onChange={e => setCreateName(e.target.value)}
                    placeholder="e.g. Design Assets, Marketing Hub..."
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && handleCreateWorkspace()}
                  />
                </div>
                {createError && <div className="ws-error"><ErrorIcon sx={{ fontSize: 13 }} /> {createError}</div>}
                <button className="ws-btn ws-btn-primary" onClick={handleCreateWorkspace} disabled={createLoading} style={{ alignSelf: 'flex-end' }}>
                  {createLoading ? <AutorenewIcon sx={{ fontSize: 14 }} /> : <AddIcon sx={{ fontSize: 14 }} />} Create Workspace
                </button>
              </div>
            )}

            {/* ── GENERAL TAB ── */}
            {activeTab === 'general' && workspace && (
              <>
                {isAdmin && (
                  <div className="ws-section">
                    <div className="ws-section-title"><EditIcon sx={{ fontSize: 13, color: '#5c9eff' }} /> Workspace Name</div>
                    <div className="ws-row">
                      <input className="ws-input" value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRename()} style={{ flex: 1 }} />
                      <button className="ws-btn ws-btn-primary" onClick={handleRename} disabled={renameLoading || !renameValue.trim() || renameValue === workspace.name} style={{ flexShrink: 0 }}>
                        {renameLoading ? <AutorenewIcon sx={{ fontSize: 13 }} /> : <><CheckIcon sx={{ fontSize: 13 }} /> Save</>}
                      </button>
                    </div>
                  </div>
                )}

                <div className="ws-danger-zone">
                  <div className="ws-danger-title"><ShieldIcon sx={{ fontSize: 14 }} /> Danger Zone</div>
                  <div className="ws-danger-row">
                    <div>
                      <div className="ws-danger-label">Leave Workspace</div>
                      <div className="ws-danger-sub">Remove yourself from this workspace.</div>
                    </div>
                    <button className="ws-btn ws-btn-danger" onClick={handleLeave} disabled={dangerLoading}>
                      {dangerLoading ? <AutorenewIcon sx={{ fontSize: 13 }} /> : <><LogoutIcon sx={{ fontSize: 13 }} /> Leave</>}
                    </button>
                  </div>
                  {isOwner && (
                    <div className="ws-danger-row">
                      <div>
                        <div className="ws-danger-label">Delete Workspace</div>
                        <div className="ws-danger-sub">Permanently delete and all assets.</div>
                      </div>
                      <button className="ws-btn" onClick={handleDelete} disabled={dangerLoading} style={{ background: '#dc2626', color: '#fff', border: 'none' }}>
                        {dangerLoading ? <AutorenewIcon sx={{ fontSize: 13 }} /> : <><DeleteIcon sx={{ fontSize: 13 }} /> Delete</>}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ── MEMBERS TAB ── */}
            {activeTab === 'members' && workspace && (
              <>
                {isAdmin && (
                  <div className="ws-section">
                    <div className="ws-section-title"><AddIcon sx={{ fontSize: 13, color: '#5c9eff' }} /> Invite New Member</div>
                    <div className="ws-row">
                      <input className="ws-input" placeholder="User email address" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} style={{ flex: 1 }} onKeyDown={e => e.key === 'Enter' && handleInvite()} />
                      <select className="ws-select" value={inviteRole} onChange={e => setInviteRole(e.target.value)} style={{ width: '105px', flexShrink: 0 }}>
                        <option value="Admin">Admin</option>
                        <option value="Member">Member</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                      <button className="ws-btn ws-btn-primary" onClick={handleInvite} disabled={inviteLoading} style={{ flexShrink: 0 }}>
                        {inviteLoading ? <AutorenewIcon sx={{ fontSize: 13 }} /> : 'Invite'}
                      </button>
                    </div>
                    {inviteError && <div className="ws-error"><ErrorIcon sx={{ fontSize: 13 }} /> {inviteError}</div>}
                  </div>
                )}

                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>
                    Members ({workspace.members.length})
                  </div>
                  <div className="ws-member-list">
                    {workspace.members.map(member => (
                      <div key={member.userId} className="ws-member">
                        <div className="ws-member-avatar">{(member.user?.username || 'U')[0].toUpperCase()}</div>
                        <div className="ws-member-info">
                          <div className="ws-member-name">{member.user?.username || member.userId}</div>
                          {member.user?.email && <div className="ws-member-email">{member.user.email}</div>}
                        </div>
                        {isAdmin && member.role !== 'Owner' && member.userId !== authStore.user?.userId ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <select className="ws-select" value={member.role} onChange={e => handleRoleChange(member.userId, e.target.value)} style={{ width: '90px', padding: '4px 8px', fontSize: '12px' }}>
                              <option value="Admin">Admin</option>
                              <option value="Member">Member</option>
                              <option value="Viewer">Viewer</option>
                            </select>
                            <button className="ws-icon-btn" onClick={() => handleRemove(member)} title="Remove"><DeleteIcon sx={{ fontSize: 13 }} /></button>
                          </div>
                        ) : (
                          <span className={`ws-badge ${member.role === 'Owner' ? 'owner' : ''}`}>{member.role}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}