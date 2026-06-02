"use client"
import DeleteIcon from '@mui/icons-material/Delete';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ShieldIcon from '@mui/icons-material/Shield';
import LogoutIcon from '@mui/icons-material/Logout';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import ErrorIcon from '@mui/icons-material/Error';
import InboxIcon from '@mui/icons-material/Inbox';
import FolderIcon from '@mui/icons-material/Folder';
import UndoIcon from '@mui/icons-material/Undo';
import ImageIcon from '@mui/icons-material/Image';
import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTrashStore } from '../../stores/useTrashStore'
import { useAuthStore } from '../../stores/useAuthStore'
import { useConfirmStore } from '../../stores/useConfirmStore'

import toast from 'react-hot-toast'

export default function TrashView() {
  const router = useRouter()
  const { trashedFolders, trashedImages, loading, error, fetchTrash, restoreItem, permanentDelete, emptyTrash } = useTrashStore()
  const { ask } = useConfirmStore()
  const { user, logout } = useAuthStore()
  const [showProfileDropdown, setShowProfileDropdown] = React.useState(false)

  const trashedSize = React.useMemo(() => {
    return trashedImages.reduce((sum, img) => sum + (img.size || 0), 0)
  }, [trashedImages])

  useEffect(() => {
    fetchTrash()
  }, [fetchTrash])

  useEffect(() => {
    const close = () => setShowProfileDropdown(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const handleRestore = async (id, type) => {
    try { await restoreItem(id, type); toast.success('Item restored successfully') }
    catch { toast.error('Failed to restore item') }
  }

  const handleDelete = async (id, type) => {
    const confirmed = await ask({
      title: 'Delete Permanently?',
      message: 'This action cannot be undone. The item will be removed forever.',
      confirmText: 'Delete',
      isDanger: true
    })
    if (!confirmed) return
    try { await permanentDelete(id, type); toast.success('Item deleted permanently') }
    catch { toast.error('Failed to delete item') }
  }

  const handleEmptyTrash = async () => {
    const confirmed = await ask({
      title: 'Empty Trash Bin?',
      message: 'Are you sure you want to delete everything in the trash? This action is permanent.',
      confirmText: 'Empty Everything',
      isDanger: true
    })
    if (!confirmed) return
    try { await emptyTrash(); toast.success('Trash emptied') }
    catch { toast.error('Failed to empty trash') }
  }

  const handleLogout = () => { logout() }

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B'
    const k = 1024; const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const formatDate = (d) => {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const isEmpty = trashedFolders.length === 0 && trashedImages.length === 0

  return (
    <>
      <style>{TRASH_CSS}</style>
      <div className="tr-app">
        {/* Topbar */}
        <header className="tr-topbar">
          <div className="tr-topbar-left">
            <div className="tr-logo-wrap" onClick={() => router.push('/dashboard')} style={{ cursor: 'pointer' }}>
              <div className="tr-logo-icon">
                <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <span className="tr-logo-text">TarcinCDN</span>
            </div>
            <div className="tr-trash-badge">
              <DeleteIcon sx={{ fontSize: 12 }} /> Trash Bin
            </div>
          </div>

          <div className="tr-topbar-right">
            <button className="tr-btn-back" onClick={() => router.push('/dashboard')}>
              <DashboardIcon sx={{ fontSize: 14 }} /> Dashboard
            </button>
            <div
              className="tr-user-pill"
              onClick={e => { e.stopPropagation(); setShowProfileDropdown(p => !p) }}
              style={{ position: 'relative', cursor: 'pointer' }}
            >
              <div className="tr-avatar">{user?.username?.[0]?.toUpperCase()}</div>
              <span className="tr-username">{user?.username}</span>
              <ExpandMoreIcon sx={{ fontSize: 13, color: '#64748b' }} />
              {showProfileDropdown && (
                <div className="tr-profile-dropdown" onClick={e => e.stopPropagation()}>
                  <button className="tr-profile-dd-item" onClick={() => { setShowProfileDropdown(false); router.push('/admin') }}>
                    <ShieldIcon sx={{ fontSize: 14, color: '#5c9eff' }} /> Admin Panel
                  </button>
                  <div className="tr-profile-dd-divider" />
                  <button className="tr-profile-dd-item danger" onClick={() => { setShowProfileDropdown(false); handleLogout() }}>
                    <LogoutIcon sx={{ fontSize: 14 }} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Body */}
        <div className="tr-body">
          {/* Toolbar */}
          <div className="tr-toolbar">
            <div>
              <h2 className="tr-title"><DeleteIcon sx={{ fontSize: 18 }} /> Recover Deleted Items</h2>
              <p className="tr-subtitle">
                Items here will be permanently deleted after 30 days.
                {trashedSize > 0 && (
                  <span className="tr-size-badge">Trash size: {formatBytes(trashedSize)}</span>
                )}
              </p>
            </div>
            {!isEmpty && !loading && (
              <button className="tr-btn-empty" onClick={handleEmptyTrash}>
                <DeleteIcon sx={{ fontSize: 14 }} /> Empty Trash
              </button>
            )}
          </div>

          {/* Table area */}
          <div className="tr-table-wrap">
            {loading ? (
              <div className="tr-loading">
                <AutorenewIcon sx={{ fontSize: 28 }} />
                <span>Scanning trash contents...</span>
              </div>
            ) : error ? (
              <div className="tr-error">
                <ErrorIcon sx={{ fontSize: 20 }} />
                <p>{error}</p>
                <button className="tr-btn-back-ghost" onClick={fetchTrash}>Try Again</button>
              </div>
            ) : isEmpty ? (
              <div className="tr-empty">
                <div className="tr-empty-icon-wrap">
                  <InboxIcon sx={{ fontSize: 40, color: '#3d5280' }} />
                </div>
                <h3 className="tr-empty-title">Your trash is empty</h3>
                <p className="tr-empty-sub">Deleted items will appear here before being removed forever.</p>
                <button className="tr-btn-dash" onClick={() => router.push('/dashboard')}>
                  Return to Dashboard
                </button>
              </div>
            ) : (
              <table className="tr-table">
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th>Type</th>
                    <th>Size</th>
                    <th>Deleted At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trashedFolders.map(folder => (
                    <tr key={folder._id} className="tr-table-row">
                      <td className="tr-name-cell">
                        <FolderIcon sx={{ fontSize: 16, color: '#fbbf24' }} />
                        <span>{folder.name}</span>
                      </td>
                      <td><span className="tr-badge folder">Folder</span></td>
                      <td className="tr-date">—</td>
                      <td className="tr-date">{formatDate(folder.updatedAt)}</td>
                      <td className="tr-actions-cell">
                        <button className="tr-icon-btn" title="Restore" onClick={() => handleRestore(folder._id, 'folder')}>
                          <UndoIcon sx={{ fontSize: 14 }} />
                          <span>Restore</span>
                        </button>
                        <button className="tr-icon-btn danger" title="Delete Permanently" onClick={() => handleDelete(folder._id, 'folder')}>
                          <DeleteIcon sx={{ fontSize: 14 }} />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {trashedImages.map(image => (
                    <tr key={image._id} className="tr-table-row">
                      <td className="tr-name-cell">
                        <ImageIcon sx={{ fontSize: 16, color: '#5c9eff' }} />
                        <span>{image.originalName}</span>
                      </td>
                      <td><span className="tr-badge file">{image.format?.toUpperCase() || 'FILE'}</span></td>
                      <td className="tr-date">{formatBytes(image.size)}</td>
                      <td className="tr-date">{formatDate(image.updatedAt)}</td>
                      <td className="tr-actions-cell">
                        <button className="tr-icon-btn" title="Restore" onClick={() => handleRestore(image._id, 'image')}>
                          <UndoIcon sx={{ fontSize: 14 }} />
                          <span>Restore</span>
                        </button>
                        <button className="tr-icon-btn danger" title="Delete Permanently" onClick={() => handleDelete(image._id, 'image')}>
                          <DeleteIcon sx={{ fontSize: 14 }} />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

const TRASH_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }

  .tr-app {
    font-family: 'Roboto', sans-serif;
    background: #f0f5ff; color: #0f172a;
    min-height: 100vh; display: flex; flex-direction: column;
  }
  .tr-topbar {
    height: 60px; background: #ffffff; border-bottom: 1px solid #e2e8f0;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 24px; flex-shrink: 0; z-index: 100;
  }
  .tr-topbar-left { display: flex; align-items: center; gap: 14px; }
  .tr-topbar-right { display: flex; align-items: center; gap: 12px; }
  .tr-logo-wrap { display: flex; align-items: center; gap: 10px; }
  .tr-logo-icon { width: 34px; height: 34px; border-radius: 8px; overflow: hidden; flex-shrink: 0; }
  .tr-logo-text { font-weight: 800; font-size: 17px; color: #0f172a; letter-spacing: -0.4px; }
  .tr-trash-badge {
    display: flex; align-items: center; gap: 6px;
    background: #fef2f2; border: 1px solid #fecaca;
    color: #dc2626; padding: 4px 12px; border-radius: 20px;
    font-size: 12px; font-weight: 700;
  }
  .tr-btn-back {
    display: flex; align-items: center; gap: 7px; padding: 7px 16px;
    background: #ffffff; color: #64748b; border: 1.5px solid #e2e8f0;
    border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer;
    font-family: 'Roboto', inherit; transition: all 0.15s;
  }
  .tr-btn-back:hover { border-color: #2563eb; color: #2563eb; background: #f0f6ff; }
  .tr-user-pill { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border-radius: 24px; transition: background 0.15s; user-select: none; }
  .tr-user-pill:hover { background: #f0f5ff; }
  .tr-avatar {
    width: 34px; height: 34px; border-radius: 50%;
    background: linear-gradient(135deg, #1d4ed8, #2563eb);
    color: #fff; display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 14px; flex-shrink: 0;
    border: 2px solid #bfd9ff;
  }
  .tr-username { font-weight: 600; font-size: 14px; color: #1e293b; }
  .tr-profile-dropdown {
    position: absolute; top: calc(100% + 8px); right: 0;
    background: #ffffff; border: 1px solid #e2e8f0;
    border-radius: 12px; padding: 6px; min-width: 190px;
    z-index: 1000; box-shadow: 0 8px 32px rgba(15,23,42,0.12);
    animation: ddIn 0.15s ease;
  }
  @keyframes ddIn { from { opacity: 0; transform: translateY(-6px) scale(0.97); } to { opacity: 1; transform: none; } }
  .tr-profile-dd-item {
    display: flex; align-items: center; gap: 9px;
    width: 100%; padding: 10px 14px; border-radius: 8px;
    background: none; border: none; color: #475569;
    font-size: 14px; font-family: 'Roboto', inherit; font-weight: 500; cursor: pointer; text-align: left;
    transition: all 0.1s;
  }
  .tr-profile-dd-item:hover { background: #f0f5ff; color: #0f172a; }
  .tr-profile-dd-item.danger:hover { background: #fef2f2; color: #dc2626; }
  .tr-profile-dd-divider { height: 1px; background: #e2e8f0; margin: 4px 0; }

  .tr-body { flex: 1; padding: 28px 32px; display: flex; flex-direction: column; gap: 24px; max-width: 1200px; width: 100%; margin: 0 auto; }

  .tr-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .tr-title { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 800; color: #1e293b; margin-bottom: 6px; }
  .tr-subtitle { font-size: 13.5px; color: #64748b; }
  .tr-size-badge { margin-left: 10px; font-weight: 700; color: #dc2626; }
  .tr-btn-empty {
    display: flex; align-items: center; gap: 7px; padding: 9px 20px;
    background: #fef2f2; color: #dc2626;
    border: 1.5px solid #fecaca; border-radius: 10px;
    font-size: 13.5px; font-weight: 700; cursor: pointer;
    font-family: 'Roboto', inherit; transition: all 0.15s; flex-shrink: 0;
  }
  .tr-btn-empty:hover { background: #fee2e2; border-color: #dc2626; transform: translateY(-1px); }
  .tr-btn-dash {
    display: inline-flex; align-items: center; gap: 7px; padding: 9px 24px;
    background: #2563eb; color: #fff; border: none; border-radius: 10px;
    font-size: 14px; font-weight: 700; cursor: pointer;
    font-family: 'Roboto', inherit; transition: all 0.15s;
    box-shadow: 0 4px 14px rgba(37,99,235,0.25); margin-top: 8px;
  }
  .tr-btn-dash:hover { background: #1d4ed8; }
  .tr-btn-back-ghost {
    display: inline-flex; align-items: center; padding: 8px 18px;
    background: #f0f5ff; color: #64748b; border: 1.5px solid #e2e8f0; border-radius: 9px;
    font-size: 14px; cursor: pointer; font-family: 'Roboto', inherit;
    transition: all 0.15s; margin-top: 10px;
  }
  .tr-btn-back-ghost:hover { color: #1e293b; background: #e2e8f0; }

  .tr-table-wrap { background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; overflow: hidden; min-height: 400px; display: flex; flex-direction: column; box-shadow: 0 2px 12px rgba(15,23,42,0.06); }
  .tr-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .tr-table thead tr { background: #f8faff; }
  .tr-table th {
    padding: 13px 16px; text-align: left; font-size: 11px; font-weight: 700;
    color: #94a3b8; letter-spacing: 1px; text-transform: uppercase;
    border-bottom: 1px solid #e2e8f0;
  }
  .tr-table-row { border-bottom: 1px solid #f0f5ff; transition: background 0.1s; }
  .tr-table-row:last-child { border-bottom: none; }
  .tr-table-row:hover { background: #f8faff; }
  .tr-table td { padding: 12px 16px; vertical-align: middle; }
  .tr-name-cell { display: flex; align-items: center; gap: 10px; font-weight: 600; color: #1e293b; }
  .tr-date { font-size: 12.5px; color: #64748b; }
  .tr-badge { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 6px; }
  .tr-badge.folder { background: #fffbeb; color: #d97706; }
  .tr-badge.file { background: #f0f6ff; color: #2563eb; }
  .tr-actions-cell { display: flex; align-items: center; gap: 8px; }
  .tr-icon-btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 14px; border-radius: 8px;
    background: #f0f6ff; border: none; color: #2563eb;
    cursor: pointer; font-size: 12.5px; font-weight: 600;
    font-family: 'Roboto', inherit; transition: all 0.15s;
  }
  .tr-icon-btn:hover { background: #2563eb; color: #fff; }
  .tr-icon-btn.danger { color: #dc2626; background: #fef2f2; }
  .tr-icon-btn.danger:hover { background: #dc2626; color: #fff; }

  .tr-loading { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 60px; color: #64748b; font-size: 14px; flex: 1; }
  .tr-error { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 60px; color: #dc2626; font-size: 14px; flex: 1; }
  .tr-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 60px; flex: 1; }
  .tr-empty-icon-wrap { width: 80px; height: 80px; border-radius: 50%; background: #f0f5ff; border: 2px solid #e2e8f0; display: flex; align-items: center; justify-content: center; margin-bottom: 8px; }
  .tr-empty-title { font-size: 18px; font-weight: 700; color: #1e293b; }
  .tr-empty-sub { font-size: 13.5px; color: #64748b; text-align: center; max-width: 360px; }

  .spin { animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
`