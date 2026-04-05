import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import toast from 'react-hot-toast'
import FolderIcon from '../components/FolderIcon.jsx'
import {
  ImageIcon, LogOut, HardDrive, Folder, FolderOpen, FolderPlus, FolderInput,
  Database, ChevronRight, Upload, LayoutGrid, LayoutDashboard, Grid2x2, Grid3x3, AlignLeft,
  Table2, Loader2, AlertCircle, Pencil, Trash2, ExternalLink, Link2, Check,
  ArrowUpDown, ArrowUp, ArrowDown, Eye, Shield, Film, FileText, Download, X,
  FileSpreadsheet, Presentation, FileCode, Cloud
} from 'lucide-react'

const DashboardView = () => {
  const navigate = useNavigate()
  const authStore = useAuthStore()
  const explorerStore = useExplorerStore()

  // View mode: 'very-big' | 'extra-large' | 'medium' | 'small' | 'tiles' | 'list' | 'details'
  const [viewMode, setViewMode] = useState('medium')
  
  const folderIconSize = useMemo(() => {
    return { 'very-big': 80, 'extra-large': 56, medium: 44, small: 30 }[viewMode] || 44
  }, [viewMode])

  const viewModeLabel = useMemo(() => {
    return {
      'very-big': 'Very Big Icons', 'extra-large': 'Extra Large Icons', medium: 'Medium Icons', small: 'Small Icons',
      list: 'List', details: 'Details'
    }[viewMode]
  }, [viewMode])

  // Sort
  const [sortBy, setSortByState] = useState('name') // name | date | size | type
  const [sortDir, setSortDir] = useState('asc')

  const toggleSortDir = () => setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')
  
  const setSortBy = (field) => {
    if (sortBy === field) {
      toggleSortDir()
    } else {
      setSortByState(field)
      setSortDir('asc')
    }
  }

  const sortItems = (arr, key) => {
    return [...arr].sort((a, b) => {
      let va, vb
      if (key === 'name') {
        va = (a.name || a.originalName || '').toLowerCase()
        vb = (b.name || b.originalName || '').toLowerCase()
      } else if (key === 'date') {
        va = new Date(a.createdAt)
        vb = new Date(b.createdAt)
      } else if (key === 'size') {
        va = a.size || 0
        vb = b.size || 0
      } else if (key === 'type') {
        va = (a.mimeType || 'folder').toLowerCase()
        vb = (b.mimeType || 'folder').toLowerCase()
      }
      
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }

  const sortedFolders = useMemo(() => sortItems(explorerStore.folders, sortBy === 'size' ? 'name' : sortBy), [explorerStore.folders, sortBy, sortDir])
  const sortedImages = useMemo(() => sortItems(explorerStore.images, sortBy), [explorerStore.images, sortBy, sortDir])

  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadLabel, setUploadLabel] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [uploadPercent, setUploadPercent] = useState(0)
  const [copiedId, setCopiedId] = useState(null)

  const [modal, setModal] = useState({
    newFolder: false, renameFolder: false, renameImage: false,
    moveImage: false, deleteConfirm: false,
    folderName: '', imageName: '', targetFolderId: null,
    targetItem: null, deleteTarget: null, error: '', loading: false,
    viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '' }
  })

  const totalSizeMB = useMemo(() => {
    const total = explorerStore.images.reduce((a, i) => a + i.size, 0)
    return total === 0 ? '0 B' : formatSize(total)
  }, [explorerStore.images])

  function formatSize(bytes) {
    if (bytes === 0 || !bytes) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
  }

  function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const closeModals = () => {
    setModal({
      newFolder: false, renameFolder: false, renameImage: false,
      moveImage: false, deleteConfirm: false,
      folderName: '', imageName: '', targetFolderId: null,
      targetItem: null, deleteTarget: null, error: '', loading: false,
      viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '' }
    })
  }

  const triggerUpload = () => fileInputRef.current?.click()

  const processFiles = async (files) => {
    if (!files.length) return
    setUploadError(''); setUploading(true)
    for (let i = 0; i < files.length; i++) {
        setUploadLabel(`${i + 1}/${files.length}`)
        setUploadPercent(0)
        try { 
            await explorerStore.uploadImage(files[i], (percent) => {
                setUploadPercent(percent)
            }) 
            toast.success(`Uploaded: ${files[i].name}`)
        }
        catch (err) { 
            const msg = err.response?.data?.message || `Failed: ${files[i].name}`
            setUploadError(msg) 
            toast.error(msg)
        }
    }
    setUploading(false)
  }

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files)
    await processFiles(files)
    e.target.value = ''
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files)
    await processFiles(files)
  }

  // Folder actions
  const openNewFolder = () => setModal(prev => ({ ...prev, newFolder: true, folderName: '', error: '' }))
  const submitNewFolder = async () => {
    if (!modal.folderName.trim()) return
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      await explorerStore.createFolder(modal.folderName, explorerStore.currentFolderId)
      toast.success("Folder created")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create folder'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }

  const openRenameFolder = (folder) => setModal(prev => ({ ...prev, renameFolder: true, folderName: folder.name, targetItem: folder, error: '' }))
  const submitRenameFolder = async () => {
    if (!modal.folderName.trim()) return
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      await explorerStore.renameFolder(modal.targetItem._id, modal.folderName)
      toast.success("Folder renamed")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to rename folder'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }
  const confirmDeleteFolder = (folder) => setModal(prev => ({ ...prev, deleteConfirm: true, deleteTarget: { type: 'folder', item: folder }, error: '' }))

  // Image actions
  const openRenameImage = (image) => setModal(prev => ({ ...prev, renameImage: true, imageName: image.originalName, targetItem: image, error: '' }))
  const submitRenameImage = async () => {
    if (!modal.imageName.trim()) return
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      await explorerStore.renameImage(modal.targetItem._id, modal.imageName)
      toast.success("Updated successfully")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to rename'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }
  const openMoveImage = (image) => setModal(prev => ({ ...prev, moveImage: true, targetItem: image, targetFolderId: image.folderId || null, error: '' }))
  const submitMoveImage = async () => {
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      await explorerStore.moveImage(modal.targetItem._id, modal.targetFolderId)
      toast.success("Moved successfully")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to move'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }
  const confirmDeleteImage = (image) => setModal(prev => ({ ...prev, deleteConfirm: true, deleteTarget: { type: 'image', item: image }, error: '' }))
  const submitDelete = async () => {
    setModal(prev => ({ ...prev, loading: true, error: '' }))
    try {
      const { type, item } = modal.deleteTarget
      if (type === 'folder') await explorerStore.deleteFolder(item._id)
      else await explorerStore.deleteImage(item._id)
      toast.success("Deleted successfully")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Delete failed'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }

  const copyUrl = (url, id) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2500)
    })
  }

  const openAsset = async (asset) => {
    const textTypes = ['text/plain', 'text/csv', 'application/json', 'application/xml']
    const isOffice = [
        'application/msword', 
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ].includes(asset.mimeType)

    // Images
    if (asset.type === 'image') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'image', url: asset.cdnUrl, title: asset.originalName, downloadUrl: asset.cdnUrl } }))
        return
    }

    // Videos
    if (asset.type === 'video') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'video', url: asset.cdnUrl, title: asset.originalName, downloadUrl: asset.cdnUrl } }))
        return
    }

    // PDF
    if (asset.mimeType === 'application/pdf') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'pdf', url: asset.cdnUrl, title: asset.originalName, downloadUrl: asset.cdnUrl } }))
        return
    }

    // Text types
    if (asset.type === 'document' && textTypes.includes(asset.mimeType)) {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'text', title: asset.originalName, content: 'Loading...', downloadUrl: asset.cdnUrl }, loading: true }))
        try {
            const response = await fetch(asset.cdnUrl)
            const text = await response.text()
            setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'text', title: asset.originalName, content: text, downloadUrl: asset.cdnUrl }, loading: false }))
        } catch (err) {
            setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'text', title: asset.originalName, content: 'Error loading file content.', downloadUrl: asset.cdnUrl }, loading: false }))
        }
        return
    } 
    
    // Office files
    if (isOffice) {
        const officeUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(asset.cdnUrl)}`
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'office', url: officeUrl, title: asset.originalName, downloadUrl: asset.cdnUrl } }))
        return
    }

    // Fallback: Open in new tab
    window.open(asset.cdnUrl, '_blank')
  }
  const handleLogout = () => {
    authStore.logout()
    navigate('/login')
  }

  useEffect(() => {
    explorerStore.fetchContents()
    explorerStore.fetchAllFolders()
    authStore.fetchMe()
  }, [])

  return (
    <div className="fm-app">
      {/* ===== Top Bar ===== */}
      <header className="fm-topbar">
        <div className="fm-topbar-left">
          <div className="fm-logo">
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

      {/* ===== Ribbon ===== */}
      <div className="fm-ribbon">
        {/* New / Upload */}
        <div className="fm-ribbon-group">
          <button className="fm-ribbon-btn" onClick={openNewFolder}>
            <FolderPlus size={22} /><span>New Folder</span>
          </button>
          <button className="fm-ribbon-btn" onClick={triggerUpload}>
            <Upload size={22} /><span>Upload</span>
          </button>
        </div>

        {/* View modes */}
        <div className="fm-ribbon-group">
          <button className={`fm-ribbon-btn ${viewMode === 'very-big' ? 'active' : ''}`} onClick={() => setViewMode('very-big')} title="Very Big Icons">
            <LayoutDashboard size={22} /><span>Very Big</span>
          </button>
          <button className={`fm-ribbon-btn ${viewMode === 'extra-large' ? 'active' : ''}`} onClick={() => setViewMode('extra-large')} title="Extra Large Icons">
            <LayoutGrid size={22} /><span>Large</span>
          </button>
          <button className={`fm-ribbon-btn ${viewMode === 'medium' ? 'active' : ''}`} onClick={() => setViewMode('medium')} title="Medium Icons">
            <Grid2x2 size={22} /><span>Medium</span>
          </button>
          <button className={`fm-ribbon-btn ${viewMode === 'small' ? 'active' : ''}`} onClick={() => setViewMode('small')} title="Small Icons">
            <Grid3x3 size={22} /><span>Small</span>
          </button>
          <button className={`fm-ribbon-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')} title="List">
            <AlignLeft size={22} /><span>List</span>
          </button>
          <button className={`fm-ribbon-btn ${viewMode === 'details' ? 'active' : ''}`} onClick={() => setViewMode('details')} title="Details">
            <Table2 size={22} /><span>Details</span>
          </button>
        </div>

        {/* Sort */}
        <div className="fm-ribbon-group">
          <div className="fm-sort-wrap">
            <ArrowUpDown size={14} className="fm-sort-icon" />
            <select value={sortBy} onChange={(e) => setSortByState(e.target.value)} className="fm-sort-select">
              <option value="name">Name</option>
              <option value="date">Date Modified</option>
              <option value="size">Size</option>
              <option value="type">Type</option>
            </select>
            <button className="fm-sort-dir-btn" onClick={toggleSortDir} title={sortDir === 'asc' ? 'Ascending' : 'Descending'}>
              {sortDir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            </button>
          </div>
        </div>

        {/* Upload feedback */}
        {uploading && (
            <div className="fm-ribbon-info">
                <Loader2 size={13} className="spin" /> 
                Uploading {uploadLabel}... {uploadPercent}%
                <div className="fm-progress-mini">
                    <div className="fm-progress-mini-bar" style={{ width: `${uploadPercent}%` }}></div>
                </div>
            </div>
        )}

      </div>

      <div className="fm-body">
        {/* ===== Sidebar ===== */}
        <aside className="fm-sidebar">
          <div className="fm-sidebar-section">
            <span className="fm-sidebar-label">Navigation</span>
            <button className={`fm-tree-item ${!explorerStore.currentFolderId ? 'active' : ''}`} onClick={() => explorerStore.navigateTo(null, null)}>
              <HardDrive size={16} /> Root
            </button>
            {explorerStore.allFolders.map(f => (
              <button key={f._id}
                className={`fm-tree-item indent ${explorerStore.currentFolderId === f._id ? 'active' : ''}`}
                onClick={() => explorerStore.navigateTo(f._id, f.name)}
              >
                {explorerStore.currentFolderId === f._id ? <FolderOpen size={15} /> : <Folder size={15} />}
                {f.name}
              </button>
            ))}
          </div>
          <div className="fm-sidebar-divider"></div>
          <div className="fm-sidebar-section">
            <button className="fm-tree-item" onClick={() => navigate('/trash')}>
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

            <div className="fm-stat" style={{ marginTop: '5px' }}><ImageIcon size={13} /> {explorerStore.images.length + explorerStore.folders.length} items</div>
            <div className="fm-stat"><FolderOpen size={13} /> {explorerStore.allFolders.length} folders</div>
          </div>
        </aside>

        {/* ===== Main ===== */}
        <main className="fm-main">
          {/* Address Bar */}
          <div className="fm-addressbar">
            <nav className="fm-breadcrumb">
              <ChevronRight size={13} className="fm-crumb-sep" style={{ opacity: 0.3 }} />
              <button className={`fm-crumb ${!explorerStore.currentFolderId ? 'active' : ''}`} onClick={() => explorerStore.navigateTo(null, null)}>
                <HardDrive size={12} /> Root
              </button>
              {explorerStore.breadcrumb.map((crumb, i) => (
                <React.Fragment key={crumb._id}>
                  <ChevronRight size={13} className="fm-crumb-sep" />
                  <button className={`fm-crumb ${i === explorerStore.breadcrumb.length - 1 ? 'active' : ''}`} onClick={() => explorerStore.navigateTo(crumb._id, crumb.name)}>
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <input ref={fileInputRef} type="file" accept="image/*,video/*,.tif,.tiff,.ico,.heic,.heif,.mp4,.avi,.mov,.wmv,.flv,.mkv,.webm,.3gp,.mpeg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.html,.json,.xml" multiple className="hidden" onChange={handleUpload} />

          {/* Content */}
          <div 
            className={`fm-content ${isDragging ? 'drag-over' : ''}`} 
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }} 
            onDragLeave={() => setIsDragging(false)} 
            onDrop={handleDrop}
          >

            {/* Loading */}
            {explorerStore.loading ? (
              <div className={`fm-skeletons fm-skeletons--${viewMode}`}>
                {[...Array(8)].map((_, i) => <div key={i} className="fm-skeleton"></div>)}
              </div>
            ) : explorerStore.folders.length === 0 && explorerStore.images.length === 0 ? (
              /* Empty */
              <div className="fm-empty">
                <div className="fm-empty-icon"><FolderOpen size={36} /></div>
                <p className="fm-empty-title">This folder is empty</p>
                <p className="fm-empty-sub">Drag images here or click Upload</p>
              </div>
            ) : (
                <>
                {/* ===== EXTRA LARGE / MEDIUM / SMALL / VERY BIG ICONS ===== */}
                {['very-big', 'extra-large', 'medium', 'small'].includes(viewMode) && (
                    <div className={`fm-icons-grid fm-icons-grid--${viewMode}`}>
                    {/* Folders */}
                    {sortedFolders.map(folder => (
                        <div key={folder._id} className="fm-icon-item fm-icon-folder" onDoubleClick={() => explorerStore.navigateTo(folder._id, folder.name)}>
                        <FolderIcon size={folderIconSize} />
                        <span className="fm-icon-label" title={folder.name}>{folder.name}</span>
                        <div className="fm-icon-actions">
                            <button className="fm-icon-btn" onClick={(e) => { e.stopPropagation(); openRenameFolder(folder) }} title="Rename"><Pencil size={12} /></button>
                            <button className="fm-icon-btn danger" onClick={(e) => { e.stopPropagation(); confirmDeleteFolder(folder) }} title="Delete"><Trash2 size={12} /></button>
                        </div>
                        </div>
                    ))}

                    {/* Images, Videos & Docs */}
                    {sortedImages.map(image => (
                        <div key={image._id} className="fm-icon-item fm-icon-image">
                        <div className="fm-icon-thumb">
                            {image.type === 'video' ? (
                                <video src={image.cdnUrl} className="fm-video-preview" muted onMouseOver={e => e.target.play()} onMouseOut={e => { e.target.pause(); e.target.currentTime = 0; }} />
                            ) : image.type === 'document' ? (
                                <div className="fm-document-preview">
                                    {image.mimeType?.includes('spreadsheet') || image.mimeType === 'text/csv' || image.mimeType?.includes('excel') ? (
                                        <FileSpreadsheet size={folderIconSize * 0.8} />
                                    ) : image.mimeType?.includes('presentation') || image.mimeType?.includes('powerpoint') ? (
                                        <Presentation size={folderIconSize * 0.8} />
                                    ) : image.mimeType === 'application/json' || image.mimeType === 'application/xml' || image.mimeType === 'text/html' ? (
                                        <FileCode size={folderIconSize * 0.8} />
                                    ) : (
                                        <FileText size={folderIconSize * 0.8} />
                                    )}
                                    <span className="fm-ext-badge">{image.mimeType?.split('/')[1]?.toUpperCase() || 'DOC'}</span>
                                </div>
                            ) : (
                                <img src={image.cdnUrl} alt={image.originalName} loading="lazy" />
                            )}
                            <div className="fm-icon-thumb-overlay">
                                <button className="fm-overlay-btn" onClick={() => openAsset(image)} title="Open / Preview">
                                    {[
                                        'application/msword', 
                                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                                        'application/vnd.ms-excel',
                                        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                        'application/vnd.ms-powerpoint',
                                        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                                    ].includes(image.mimeType) ? <Download size={14} /> : <Eye size={14} />}
                                </button>
                            </div>
                            {image.type === 'video' && <div className="fm-video-badge"><Film size={10} /></div>}
                        </div>
                        <span className="fm-icon-label" title={image.originalName}>{image.originalName}</span>
                        <button className={`fm-copy-url-btn ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image.cdnUrl, image._id)}>
                            {copiedId === image._id ? <Check size={11} /> : <Link2 size={11} />}
                            {copiedId === image._id ? 'Copied!' : 'Copy URL'}
                        </button>
                        <div className="fm-icon-actions">
                            <button className="fm-icon-btn" onClick={() => openRenameImage(image)} title="Rename"><Pencil size={12} /></button>
                            <button className="fm-icon-btn" onClick={() => openMoveImage(image)} title="Move"><FolderInput size={12} /></button>
                            <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)} title="Delete"><Trash2 size={12} /></button>
                        </div>
                        </div>
                    ))}
                    </div>
                )}

                {/* ===== LIST view ===== */}
                {viewMode === 'list' && (
                    <div className="fm-listview">
                    {sortedFolders.map(folder => (
                        <div key={folder._id} className="fm-listview-item fm-listview-folder" onDoubleClick={() => explorerStore.navigateTo(folder._id, folder.name)}>
                        <FolderIcon size={20} />
                        <span className="fm-listview-name">{folder.name}</span>
                        <div className="fm-listview-actions">
                            <button className="fm-icon-btn" onClick={(e) => { e.stopPropagation(); openRenameFolder(folder) }}><Pencil size={12} /></button>
                            <button className="fm-icon-btn danger" onClick={(e) => { e.stopPropagation(); confirmDeleteFolder(folder) }}><Trash2 size={12} /></button>
                        </div>
                        </div>
                    ))}
                    {sortedImages.map(image => (
                        <div key={image._id} className="fm-listview-item fm-listview-image">
                        <div className="fm-listview-img-icon">
                            {image.type === 'video' ? (
                                <div className="fm-video-list-icon"><Film size={14} /></div>
                            ) : image.type === 'document' ? (
                                <div className="fm-document-list-icon">
                                    {image.mimeType?.includes('spreadsheet') || image.mimeType === 'text/csv' || image.mimeType?.includes('excel') ? (
                                        <FileSpreadsheet size={14} />
                                    ) : image.mimeType?.includes('presentation') || image.mimeType?.includes('powerpoint') ? (
                                        <Presentation size={14} />
                                    ) : image.mimeType === 'application/json' || image.mimeType === 'application/xml' || image.mimeType === 'text/html' ? (
                                        <FileCode size={14} />
                                    ) : (
                                        <FileText size={14} />
                                    )}
                                </div>
                            ) : (
                                <img src={image.cdnUrl} alt={image.originalName} loading="lazy" />
                            )}
                        </div>
                        <span className="fm-listview-name">{image.originalName}</span>
                        <div className="fm-listview-actions">
                            <button className={`fm-copy-url-btn fm-copy-url-btn--sm ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image.cdnUrl, image._id)}>
                                {copiedId === image._id ? <Check size={10} /> : <Link2 size={10} />} {copiedId === image._id ? 'Copied!' : 'Copy URL'}
                            </button>
                            <button className="fm-icon-btn" onClick={() => openAsset(image)} title="Open">
                                {[
                                    'application/msword', 
                                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                                    'application/vnd.ms-excel',
                                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                    'application/vnd.ms-powerpoint',
                                    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                                ].includes(image.mimeType) ? <Download size={13} /> : <Eye size={13} />}
                            </button>
                            <button className="fm-icon-btn" onClick={() => openRenameImage(image)}><Pencil size={12} /></button>
                            <button className="fm-icon-btn" onClick={() => openMoveImage(image)}><FolderInput size={12} /></button>
                            <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)}><Trash2 size={12} /></button>
                        </div>
                        </div>
                    ))}
                    </div>
                )}

                {/* ===== DETAILS view ===== */}
                {viewMode === 'details' && (
                    <div className="fm-list">
                    <table className="fm-table">
                        <thead>
                        <tr>
                            <th onClick={() => setSortBy('name')} className="fm-th-sortable">Name {sortBy === 'name' && (sortDir === 'asc' ? '↑' : '↓')}</th>
                            <th>Type</th>
                            <th onClick={() => setSortBy('size')} className="fm-th-sortable">Size {sortBy === 'size' && (sortDir === 'asc' ? '↑' : '↓')}</th>
                            <th onClick={() => setSortBy('date')} className="fm-th-sortable">Date Modified {sortBy === 'date' && (sortDir === 'asc' ? '↑' : '↓')}</th>
                            <th>CDN URL</th>
                            <th>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {sortedFolders.map(folder => (
                            <tr key={folder._id} className="fm-table-row" onDoubleClick={() => explorerStore.navigateTo(folder._id, folder.name)}>
                            <td className="fm-name-cell">
                                <FolderIcon size={18} />
                                {folder.name}
                            </td>
                            <td><span className="fm-badge">Folder</span></td>
                            <td>—</td>
                            <td>{formatDate(folder.createdAt)}</td>
                            <td>—</td>
                            <td className="fm-actions-cell">
                                <button className="fm-icon-btn" onClick={() => openRenameFolder(folder)}><Pencil size={13} /></button>
                                <button className="fm-icon-btn danger" onClick={() => confirmDeleteFolder(folder)}><Trash2 size={13} /></button>
                            </td>
                            </tr>
                        ))}
                        {sortedImages.map(image => (
                            <tr key={image._id} className="fm-table-row">
                            <td className="fm-name-cell">
                                <div className="fm-detail-thumb">
                                    {image.type === 'video' ? (
                                        <div className="fm-video-table-icon"><Film size={14} /></div>
                                    ) : image.type === 'document' ? (
                                        <div className="fm-document-table-icon">
                                            {image.mimeType?.includes('spreadsheet') || image.mimeType === 'text/csv' || image.mimeType?.includes('excel') ? (
                                                <FileSpreadsheet size={14} />
                                            ) : image.mimeType?.includes('presentation') || image.mimeType?.includes('powerpoint') ? (
                                                <Presentation size={14} />
                                            ) : image.mimeType === 'application/json' || image.mimeType === 'application/xml' || image.mimeType === 'text/html' ? (
                                                <FileCode size={14} />
                                            ) : (
                                                <FileText size={14} />
                                            )}
                                        </div>
                                    ) : (
                                        <img src={image.cdnUrl} alt={image.originalName} />
                                    )}
                                </div>
                                {image.originalName}
                            </td>
                            <td><span className={`fm-badge ${image.type === 'video' ? 'video' : image.type === 'document' ? 'document' : 'image'}`}>{image.mimeType?.split('/')[1]?.toUpperCase() || 'DOC'}</span></td>
                            <td>{formatSize(image.size)}</td>
                            <td>{formatDate(image.createdAt)}</td>
                            <td>
                                <div className="fm-table-url-row">
                                <span className="fm-url-truncate">{image.cdnUrl}</span>
                                <button className={`fm-copy-url-btn fm-copy-url-btn--sm ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image.cdnUrl, image._id)}>
                                    {copiedId === image._id ? <Check size={10} /> : <Link2 size={10} />} {copiedId === image._id ? 'Copied!' : 'URL'}
                                </button>
                                </div>
                            </td>
                            <td className="fm-actions-cell">
                                <button className="fm-icon-btn" onClick={() => openAsset(image)} title="Open">
                                    {[
                                        'application/msword', 
                                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                                        'application/vnd.ms-excel',
                                        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                        'application/vnd.ms-powerpoint',
                                        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                                    ].includes(image.mimeType) ? <Download size={13} /> : <Eye size={13} />}
                                </button>
                                <button className="fm-icon-btn" onClick={() => openRenameImage(image)}><Pencil size={13} /></button>
                                <button className="fm-icon-btn" onClick={() => openMoveImage(image)}><FolderInput size={13} /></button>
                                <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)}><Trash2 size={13} /></button>
                            </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    </div>
                )}
                </>
            )}
          </div>

          {/* Status Bar */}
          <div className="fm-statusbar">
            <span><Folder size={12} /> {explorerStore.folders.length} folder{explorerStore.folders.length !== 1 ? 's' : ''}</span>
            <span><FileText size={12} /> {explorerStore.images.length} file{explorerStore.images.length !== 1 ? 's' : ''}</span>
            <span><Database size={12} /> {totalSizeMB}</span>
            <span className="fm-statusbar-view"><Eye size={12} /> {viewModeLabel}</span>
          </div>
        </main>
      </div>

      {/* ===== Modals ===== */}
      {/* New Folder */}
      {modal.newFolder && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar"><FolderPlus size={16} /><h3>New Folder</h3></div>
            <div className="fm-modal-body">
              <input value={modal.folderName} onChange={(e) => setModal(prev => ({ ...prev, folderName: e.target.value }))} className="fm-modal-input" placeholder="Enter folder name" onKeyDown={(e) => e.key === 'Enter' && submitNewFolder()} autoFocus />
              {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-primary" onClick={submitNewFolder} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Create
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Rename Folder */}
      {modal.renameFolder && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar"><Pencil size={16} /><h3>Rename Folder</h3></div>
            <div className="fm-modal-body">
              <input value={modal.folderName} onChange={(e) => setModal(prev => ({ ...prev, folderName: e.target.value }))} className="fm-modal-input" placeholder="New folder name" onKeyDown={(e) => e.key === 'Enter' && submitRenameFolder()} autoFocus />
              {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-primary" onClick={submitRenameFolder} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Rename
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Rename Image */}
      {modal.renameImage && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar"><Pencil size={16} /><h3>Rename Image</h3></div>
            <div className="fm-modal-body">
              <input value={modal.imageName} onChange={(e) => setModal(prev => ({ ...prev, imageName: e.target.value }))} className="fm-modal-input" placeholder="New name" onKeyDown={(e) => e.key === 'Enter' && submitRenameImage()} autoFocus />
              {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-primary" onClick={submitRenameImage} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Rename
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Move Image */}
      {modal.moveImage && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar"><FolderInput size={16} /><h3>Move Image</h3></div>
            <div className="fm-modal-body">
              <p className="fm-modal-sub">Select destination:</p>
              <div className="fm-folder-list">
                <button className={`fm-folder-option ${modal.targetFolderId === null ? 'active' : ''}`} onClick={() => setModal(prev => ({ ...prev, targetFolderId: null }))}><HardDrive size={14} /> Root</button>
                {explorerStore.allFolders.map(f => (
                  <button key={f._id} className={`fm-folder-option ${modal.targetFolderId === f._id ? 'active' : ''}`} onClick={() => setModal(prev => ({ ...prev, targetFolderId: f._id }))}>
                    <Folder size={14} /> {f.name}
                  </button>
                ))}
              </div>
              {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-primary" onClick={submitMoveImage} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Move Here
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete */}
      {modal.deleteConfirm && (
        <div className="fm-modal-overlay" onClick={closeModals}>
          <div className="fm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar danger"><Trash2 size={16} /><h3>Confirm Delete</h3></div>
            <div className="fm-modal-body">
              <p className="fm-modal-sub">
                {modal.deleteTarget?.type === 'folder' ? (
                    <><strong>{modal.deleteTarget.item.name}</strong> and all its contents will be moved to Trash. You can restore them from the Trash.</>
                ) : (
                    <><strong>{modal.deleteTarget?.item?.originalName}</strong> will be moved to Trash. You can restore it from the Trash.</>
                )}
              </p>
              {modal.error && <p className="fm-modal-error"><AlertCircle size={13} />{modal.error}</p>}
            </div>
            <div className="fm-modal-footer">
              <button className="fm-btn fm-btn-ghost" onClick={closeModals}>Cancel</button>
              <button className="fm-btn fm-btn-danger" onClick={submitDelete} disabled={modal.loading}>
                {modal.loading && <Loader2 size={13} className="spin" />} Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Universal Asset Viewer Modal */}
      {modal.viewer?.isOpen && (
        <div className="fm-modal-overlay" onClick={closeModals} style={{ backdropFilter: 'blur(4px)', background: 'rgba(0,0,0,0.6)' }}>
          <div className="fm-modal" style={{ width: '90%', maxWidth: '1000px', height: '85vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar" style={{ background: '#f8f9fa', borderBottom: '1px solid #e5e5e5', display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                   <FileText size={16} color="var(--primary)" />
                   <h3 style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: '14px', margin: 0 }}>{modal.viewer.title}</h3>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {modal.viewer.downloadUrl && (
                         <a href={modal.viewer.downloadUrl} download={modal.viewer.title} className="fm-btn fm-btn-ghost fm-btn-sm" style={{ textDecoration: 'none' }} title="Download File">
                            <span style={{ fontSize: '12px' }}>Download</span>
                         </a>
                    )}
                    <button className="fm-icon-btn" style={{ marginLeft: '4px' }} onClick={closeModals}><X size={18} /></button>
                </div>
            </div>
            
            <div className="fm-modal-body" style={{ flex: 1, padding: 0, overflow: 'hidden', display: 'flex', background: modal.viewer.type === 'text' ? '#fff' : '#efefef', justifyContent: 'center', alignItems: 'center' }}>
              {modal.viewer.type === 'image' && (
                  <img src={modal.viewer.url} alt={modal.viewer.title} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              )}
              {modal.viewer.type === 'video' && (
                  <video src={modal.viewer.url} controls autoPlay style={{ width: '100%', height: '100%', outline: 'none' }} />
              )}
              {modal.viewer.type === 'pdf' && (
                  <iframe src={modal.viewer.url} style={{ width: '100%', height: '100%', border: 'none' }} title={modal.viewer.title} />
              )}
              {modal.viewer.type === 'office' && (
                  <iframe src={modal.viewer.url} style={{ width: '100%', height: '100%', border: 'none' }} title={modal.viewer.title} />
              )}
              {modal.viewer.type === 'text' && (
                  <pre style={{ margin: 0, padding: '16px', width: '100%', height: '100%', overflow: 'auto', fontSize: '13px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word', textAlign: 'left', alignSelf: 'flex-start' }}>
                    {modal.viewer.content}
                  </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardView
