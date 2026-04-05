import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import { useTrashStore } from '../stores/useTrashStore'
import toast from 'react-hot-toast'
import FolderIcon from '../components/FolderIcon.jsx'
import {
  ImageIcon, LogOut, HardDrive, Trash2, Cloud, FileText, Database, FolderOpen,
  Loader2, RefreshCw, XCircle, AlertTriangle, Shield
} from 'lucide-react'

const TrashView = () => {
  const navigate = useNavigate()
  const authStore = useAuthStore()
  const explorerStore = useExplorerStore()
  const trashStore = useTrashStore()

  const [modal, setModal] = useState({
    deleteConfirm: false,
    deleteTarget: null,
    emptyConfirm: false,
    loading: false
  })

  const closeModals = () => setModal({ deleteConfirm: false, deleteTarget: null, emptyConfirm: false, loading: false })

  useEffect(() => {
    trashStore.fetchTrash()
    if (explorerStore.allFolders.length === 0) {
        explorerStore.fetchAllFolders()
    }
  }, [])

  const handleRestore = async (id, type) => {
    try {
        await trashStore.restoreItem(id, type)
        toast.success('Item restored')
        explorerStore.fetchContents() // Refresh original store silently
    } catch (err) {
        toast.error('Failed to restore item')
    }
  }

  const openPermanentDelete = (id, type, name) => {
    setModal(prev => ({ ...prev, deleteConfirm: true, deleteTarget: { id, type, name } }))
  }

  const submitPermanentDelete = async () => {
    setModal(prev => ({ ...prev, loading: true }))
    try {
        await trashStore.permanentDelete(modal.deleteTarget.id, modal.deleteTarget.type)
        toast.success('Item permanently deleted')
        closeModals()
    } catch (err) {
        toast.error('Failed to delete item')
        setModal(prev => ({ ...prev, loading: false }))
    }
  }

  const openEmptyTrash = () => {
    setModal(prev => ({ ...prev, emptyConfirm: true }))
  }

  const submitEmptyTrash = async () => {
    setModal(prev => ({ ...prev, loading: true }))
    try {
        await trashStore.emptyTrash()
        toast.success('Trash emptied')
        closeModals()
    } catch (err) {
        toast.error('Failed to empty trash')
        setModal(prev => ({ ...prev, loading: false }))
    }
  }

  const handleLogout = () => {
    authStore.logout()
    navigate('/login')
  }

  const totalSizeMB = explorerStore.images.reduce((a, i) => a + i.size, 0)
  function formatSize(bytes) {
    if (bytes === 0 || !bytes) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
  }
  
  function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const isEmpty = trashStore.trashedFolders.length === 0 && trashStore.trashedImages.length === 0

  return (
    <div className="fm-app">
      {/* Top Bar (matches Dashboard) */}
      <header className="fm-topbar">
        <div className="fm-topbar-left">
          <div className="fm-logo" onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>
            <ImageIcon size={18} /> TarcinCDN
          </div>
        </div>
        <div className="fm-topbar-right">
          {authStore.isAdmin && (
            <button className="admin-panel-btn" onClick={() => navigate('/admin')}>
              <Shield size={13} /> Admin Panel
            </button>
          )}
          <div className="fm-user">
            <div className="fm-avatar">{authStore.user?.username?.[0]?.toUpperCase()}</div>
            <span className="fm-username">{authStore.user?.username}</span>
          </div>
          <button className="btn-logout-top" onClick={handleLogout}><LogOut size={13} /> Sign Out</button>
        </div>
      </header>

      {/* Ribbon */}
      <div className="fm-ribbon" style={{ padding: '8px 16px', background: '#fefefe' }}>
        <button className="fm-btn fm-btn-danger" onClick={openEmptyTrash} disabled={isEmpty || trashStore.loading}>
            <Trash2 size={16} /> Empty Trash
        </button>
        <span style={{ marginLeft: '12px', fontSize: '13px', color: 'var(--text-muted)' }}>
            Items in trash consume your storage quota until permanently deleted.
        </span>
      </div>

      <div className="fm-body">
        {/* Sidebar (matches Dashboard for seamless nav) */}
        <aside className="fm-sidebar">
          <div className="fm-sidebar-section">
            <span className="fm-sidebar-label">Navigation</span>
            <button className="fm-tree-item" onClick={() => navigate('/dashboard')}>
              <HardDrive size={16} /> Root (Dashboard)
            </button>
          </div>
          
          <div className="fm-sidebar-divider"></div>
          <div className="fm-sidebar-section">
            <button className="fm-tree-item active">
              <Trash2 size={16} /> Trash
            </button>
          </div>
          
          <div className="fm-sidebar-divider"></div>
          <div className="fm-sidebar-section">
            <div className="fm-tree-item" style={{ cursor: 'default', color: 'var(--text-secondary)' }}>
              <Cloud size={16} /> Storage
            </div>
            <div className="fm-storage-container">
              <div className="fm-storage-bar">
                <div 
                  className={`fm-storage-progress ${((authStore.user?.usedBytes || 0) / (authStore.user?.quotaBytes || 1)) >= 0.9 ? 'danger' : ''}`}
                  style={{ width: `${Math.min(((authStore.user?.usedBytes || 0) / (authStore.user?.quotaBytes || 1)) * 100, 100)}%` }}
                ></div>
              </div>
              <div className="fm-storage-text" style={{ marginBottom: '10px' }}>
                {formatSize(authStore.user?.usedBytes)} of {formatSize(authStore.user?.quotaBytes)} used
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="fm-main" style={{ background: '#fafafa' }}>
            <div className="fm-addressbar">
                <nav className="fm-breadcrumb">
                   <h2 style={{ fontSize: '14px', margin: 0, padding: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                     <Trash2 size={16} color="var(--danger)" /> Trash
                   </h2>
                </nav>
            </div>

            <div className="fm-content" style={{ padding: '0' }}>
               {trashStore.loading ? (
                    <div className="fm-skeletons fm-skeletons--list" style={{ padding: '16px' }}>
                        {[...Array(5)].map((_, i) => <div key={i} className="fm-skeleton"></div>)}
                    </div>
               ) : isEmpty ? (
                    <div className="fm-empty">
                        <div className="fm-empty-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}><Trash2 size={36} /></div>
                        <p className="fm-empty-title">Trash is empty</p>
                        <p className="fm-empty-sub">Items you delete will appear here.</p>
                    </div>
               ) : (
                   <div className="fm-list">
                    <table className="fm-table">
                        <thead>
                        <tr>
                            <th>Name</th>
                            <th>Date Deleted</th>
                            <th style={{ width: '130px', textAlign: 'center' }}>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {trashStore.trashedFolders.map(folder => (
                            <tr key={folder._id} className="fm-table-row">
                            <td className="fm-name-cell">
                                <FolderIcon size={18} />
                                <span style={{ textDecoration: 'line-through', opacity: 0.7 }}>{folder.name}</span>
                            </td>
                            <td style={{ color: 'var(--text-muted)' }}>{formatDate(folder.trashedAt)}</td>
                            <td className="fm-actions-cell" style={{ justifyContent: 'center' }}>
                                <button className="fm-btn fm-btn-ghost fm-btn-sm" onClick={() => handleRestore(folder._id, 'folder')} title="Restore">
                                    <RefreshCw size={14} /> Restore
                                </button>
                                <button className="fm-icon-btn danger" onClick={() => openPermanentDelete(folder._id, 'folder', folder.name)} title="Delete Forever">
                                    <XCircle size={14} />
                                </button>
                            </td>
                            </tr>
                        ))}
                        {trashStore.trashedImages.map(image => (
                            <tr key={image._id} className="fm-table-row">
                            <td className="fm-name-cell">
                                <div className="fm-detail-thumb" style={{ opacity: 0.5 }}>
                                    <img src={image.cdnUrl} alt={image.originalName} />
                                </div>
                                <span style={{ textDecoration: 'line-through', opacity: 0.7 }}>{image.originalName}</span>
                            </td>
                            <td style={{ color: 'var(--text-muted)' }}>{formatDate(image.trashedAt)}</td>
                            <td className="fm-actions-cell" style={{ justifyContent: 'center' }}>
                                <button className="fm-btn fm-btn-ghost fm-btn-sm" onClick={() => handleRestore(image._id, 'image')} title="Restore">
                                    <RefreshCw size={14} /> Restore
                                </button>
                                <button className="fm-icon-btn danger" onClick={() => openPermanentDelete(image._id, 'image', image.originalName)} title="Delete Forever">
                                    <XCircle size={14} />
                                </button>
                            </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                   </div>
               )}
            </div>
        </main>
      </div>

      {/* Delete Forever Modal */}
      {modal.deleteConfirm && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar danger"><Trash2 size={16} /><h3>Delete Forever</h3></div>
            <div className="fm-modal-body">
              <p className="fm-modal-sub">
                Are you sure you want to permanently delete <strong>{modal.deleteTarget?.name}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-danger" onClick={submitPermanentDelete} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty Trash Modal */}
      {modal.emptyConfirm && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar danger"><AlertTriangle size={16} /><h3>Empty Trash</h3></div>
            <div className="fm-modal-body">
              <p className="fm-modal-sub">
                Are you sure you want to empty the trash? All files and folders will be <strong>permanently deleted</strong>. This action cannot be undone.
              </p>
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-danger" onClick={submitEmptyTrash} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Empty Trash
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

export default TrashView
