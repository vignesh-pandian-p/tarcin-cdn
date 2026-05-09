import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTrashStore } from '../stores/useTrashStore'
import { useAuthStore } from '../stores/useAuthStore'
import { useConfirmStore } from '../stores/useConfirmStore'
import { 
  Trash2, RefreshCw, Undo2, Folder, ImageIcon, 
  ChevronLeft, Loader2, AlertCircle, Inbox, Shield, User, Eye
} from 'lucide-react'
import toast from 'react-hot-toast'

const TrashView = () => {
    const navigate = useNavigate()
    const { 
        trashedFolders, trashedImages, loading, error, 
        fetchTrash, restoreItem, permanentDelete, emptyTrash 
    } = useTrashStore()
    const { ask } = useConfirmStore()
    const { user } = useAuthStore()
    const trashedSize = React.useMemo(() => {
        return trashedImages.reduce((sum, img) => sum + (img.size || 0), 0)
    }, [trashedImages])

    const roleDisplay = React.useMemo(() => {
        const isAdmin = user?.role === 'admin'
        return {
            label: isAdmin ? 'Admin Mode' : 'Owner Mode',
            icon: isAdmin ? Shield : User,
            color: '#fff',
            bg: '#3b82f6'
        }
    }, [user])

    useEffect(() => {
        fetchTrash()
    }, [fetchTrash])

    const handleRestore = async (id, type) => {
        try {
            await restoreItem(id, type)
            toast.success('Item restored successfully')
        } catch (err) {
            toast.error('Failed to restore item')
        }
    }

    const handleDelete = async (id, type) => {
        const confirmed = await ask({
            title: 'Delete Permanently?',
            message: 'This action cannot be undone. The item will be removed forever.',
            confirmText: 'Delete',
            isDanger: true
        })
        if (!confirmed) return
        
        try {
            await permanentDelete(id, type)
            toast.success('Item deleted permanently')
        } catch (err) {
            toast.error('Failed to delete item')
        }
    }

    const handleEmptyTrash = async () => {
        const confirmed = await ask({
            title: 'Empty Trash Bin?',
            message: 'Are you sure you want to delete everything in the trash? This action is permanent.',
            confirmText: 'Empty Everything',
            isDanger: true
        })
        if (!confirmed) return
        
        try {
            await emptyTrash()
            toast.success('Trash emptied')
        } catch (err) {
            toast.error('Failed to empty trash')
        }
    }

    const formatBytes = (bytes) => {
        if (!bytes) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    const isEmpty = trashedFolders.length === 0 && trashedImages.length === 0

    return (
        <div className="admin-app">
            {/* Top Bar (Consistent with Admin/Dashboard) */}
            <header className="fm-topbar" style={{ position: 'relative' }}>
                <div className="fm-topbar-left">
                    <div className="fm-logo" onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>
                        <ImageIcon size={18} /> TarcinCDN
                    </div>
                    <span className="admin-badge" style={{ background: '#fee2e2', color: '#dc2626' }}>
                        <Trash2 size={12} /> Trash Bin
                    </span>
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
                        <ChevronLeft size={14} /> Back to Dashboard
                    </button>
                    <div className="fm-user">
                        <div className="fm-avatar">{user?.username?.[0]?.toUpperCase()}</div>
                        <span className="fm-username">{user?.username}</span>
                    </div>
                </div>
            </header>

            <div className="admin-body">
                <div className="admin-toolbar" style={{ marginBottom: '25px' }}>
                    <div>
                        <h2 className="admin-title"><Trash2 size={18} /> Recover Deleted Items</h2>
                        <p style={{ fontSize: '13px', color: '#6b7280', marginTop: '4px' }}>
                            Items here will be permanently deleted after 30 days.
                            {trashedSize > 0 && <span style={{ marginLeft: '10px', fontWeight: 600, color: '#dc2626' }}>Trash size: {formatBytes(trashedSize)}</span>}
                        </p>
                    </div>
                    {!isEmpty && !loading && (
                        <button className="fm-btn fm-btn-danger" onClick={handleEmptyTrash}>
                            <Trash2 size={14} /> Empty Trash
                        </button>
                    )}
                </div>

                <div className="admin-table-wrap" style={{ minHeight: '400px', display: 'flex', flexDirection: 'column' }}>
                    {loading ? (
                        <div className="admin-loading" style={{ margin: 'auto' }}>
                            <Loader2 size={30} className="spin" />
                            <p style={{ marginTop: '12px' }}>Scanning trash contents...</p>
                        </div>
                    ) : error ? (
                        <div className="admin-error" style={{ margin: 'auto' }}>
                            <AlertCircle size={24} />
                            <p>{error}</p>
                            <button className="fm-btn mt-4" onClick={fetchTrash}>Try Again</button>
                        </div>
                    ) : isEmpty ? (
                        <div style={{ margin: 'auto', textAlign: 'center', color: '#9ca3af' }}>
                            <div style={{ background: '#f9fafb', width: '80px', height: '80px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifySelf: 'center', margin: '0 auto 20px', justifyContent: 'center' }}>
                                <Inbox size={40} />
                            </div>
                            <h3 style={{ color: '#4b5563', marginBottom: '8px' }}>Your trash is empty</h3>
                            <p style={{ fontSize: '14px' }}>Deleted items will appear here before being removed forever.</p>
                            <button className="fm-btn fm-btn-ghost mt-6" onClick={() => navigate('/dashboard')}>
                                Return to Dashboard
                            </button>
                        </div>
                    ) : (
                        <table className="fm-table">
                            <thead>
                                <tr>
                                    <th>Item Name</th>
                                    <th>Type</th>
                                    <th>Deleted At</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {trashedFolders.map(folder => (
                                    <tr key={folder._id} className="fm-table-row">
                                        <td className="fm-name-cell">
                                            <Folder size={18} style={{ color: '#fbbf24', marginRight: '12px' }} />
                                            <span style={{ fontWeight: 500 }}>{folder.name}</span>
                                        </td>
                                        <td><span className="fm-badge">Folder</span></td>
                                        <td style={{ color: '#6b7280', fontSize: '13px' }}>
                                            {new Date(folder.updatedAt).toLocaleDateString()}
                                        </td>
                                        <td className="fm-actions-cell">
                                            <button className="fm-icon-btn" title="Restore" onClick={() => handleRestore(folder._id, 'folder')}>
                                                <Undo2 size={14} />
                                            </button>
                                            <button className="fm-icon-btn danger" title="Delete Permanently" onClick={() => handleDelete(folder._id, 'folder')}>
                                                <Trash2 size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {trashedImages.map(image => (
                                    <tr key={image._id} className="fm-table-row">
                                        <td className="fm-name-cell">
                                            <ImageIcon size={18} style={{ color: '#3b82f6', marginRight: '12px' }} />
                                            <span style={{ fontWeight: 500 }}>{image.originalName}</span>
                                        </td>
                                        <td><span className="fm-badge">{image.format?.toUpperCase() || 'FILE'}</span></td>
                                        <td style={{ color: '#6b7280', fontSize: '13px' }}>
                                            {new Date(image.updatedAt).toLocaleDateString()}
                                        </td>
                                        <td className="fm-actions-cell">
                                            <button className="fm-icon-btn" title="Restore" onClick={() => handleRestore(image._id, 'image')}>
                                                <Undo2 size={14} />
                                            </button>
                                            <button className="fm-icon-btn danger" title="Delete Permanently" onClick={() => handleDelete(image._id, 'image')}>
                                                <Trash2 size={14} />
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
    )
}

export default TrashView
