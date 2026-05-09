import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import { useExplorerStore } from '../stores/useExplorerStore'
import { useWorkspaceStore } from '../stores/useWorkspaceStore'
import { useUIStore } from '../stores/useUIStore'
import { useConfirmStore } from '../stores/useConfirmStore'
import WorkspaceSwitcher from '../components/WorkspaceSwitcher'
import WorkspaceSettingsModal from '../components/WorkspaceSettingsModal'
import toast from 'react-hot-toast'
import api from '../api/axios'
import FolderIcon from '../components/FolderIcon.jsx'
import FileIcon from '../components/FileIcon.jsx'
import {
  ImageIcon, LogOut, HardDrive, Folder, FolderOpen, FolderPlus, FolderInput,
  Database, ChevronRight, Upload, LayoutGrid, LayoutDashboard, Grid2x2, Grid3x3, AlignLeft,
  Table2, Loader2, AlertCircle, Pencil, Trash2, ExternalLink, Link2, Check,
  ArrowUpDown, ArrowUp, ArrowDown, Eye, Shield, Film, FileText, Download, X,
  Presentation, FileCode, Cloud, Menu, User, Bell, KeyRound, Copy
} from 'lucide-react'
import { initiateSocketConnection, disconnectSocket, joinRoom, leaveRoom } from '../api/socket'
import { API_BASE_URL } from '../config/env'

const DashboardView = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const authStore = useAuthStore()
  const explorerStore = useExplorerStore()
  const workspaceStore = useWorkspaceStore()
  const uiStore = useUIStore()
  const { ask } = useConfirmStore()
  
  const currentWorkspace = workspaceStore.currentWorkspace
  const myRole = currentWorkspace?.members?.find(m => m.userId === authStore.user?.userId)?.role
  const isViewer = currentWorkspace && myRole === 'Viewer'
  const isAdminOrOwner = currentWorkspace && (myRole === 'Admin' || myRole === 'Owner')

  const [showWorkspaceSettings, setShowWorkspaceSettings] = useState(false)
  const [showApiTokens, setShowApiTokens] = useState(false)
  const [apiTokens, setApiTokens] = useState([])
  const [apiTokenName, setApiTokenName] = useState('CLI token')
  const [apiCommandFileName, setApiCommandFileName] = useState('file.png')
  const [newApiToken, setNewApiToken] = useState('')
  const [apiTokenLoading, setApiTokenLoading] = useState(false)
  const [apiTokenError, setApiTokenError] = useState('')

  // View mode: 'very-big' | 'extra-large' | 'medium' | 'small' | 'tiles' | 'list' | 'details'
  const [viewMode, setViewMode] = useState('medium')
  
  const roleDisplay = useMemo(() => {
    if (!currentWorkspace) return { label: 'Owner Mode', icon: Shield, color: '#fff', bg: '#3b82f6' }
    if (myRole === 'Owner') return { label: 'Owner Mode', icon: Shield, color: '#fff', bg: '#3b82f6' }
    if (myRole === 'Admin') return { label: 'Admin Mode', icon: Shield, color: '#fff', bg: '#3b82f6' }
    if (myRole === 'Member') return { label: 'Member Mode', icon: User, color: '#fff', bg: '#3b82f6' }
    if (myRole === 'Viewer') return { label: 'Viewer Mode', icon: Eye, color: '#fff', bg: '#3b82f6' }
    return { label: 'Unknown Mode', icon: AlertCircle, color: '#fff', bg: '#3b82f6' }
  }, [currentWorkspace, myRole])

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
  const [filterType, setFilterType] = useState('all')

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

  const filteredImages = useMemo(() => {
    if (filterType === 'all') return explorerStore.images
    return explorerStore.images.filter(img => {
      if (filterType === 'image') return img.type === 'image'
      if (filterType === 'video') return img.type === 'video'
      if (filterType === 'pdf') return img.mimeType === 'application/pdf'
      if (filterType === 'sheet') return img.mimeType?.includes('spreadsheet') || img.mimeType === 'text/csv' || img.mimeType?.includes('excel')
      if (filterType === 'txt') return img.mimeType === 'text/plain' || img.mimeType === 'text/html' || img.mimeType?.includes('json') || img.mimeType?.includes('xml')
      if (filterType === 'docs') return img.type === 'document' && !['application/pdf', 'text/csv', 'text/plain', 'text/html'].includes(img.mimeType) && !img.mimeType?.includes('spreadsheet') && !img.mimeType?.includes('excel') && !img.mimeType?.includes('json') && !img.mimeType?.includes('xml')
      return true
    })
  }, [explorerStore.images, filterType])

  const sortedFolders = useMemo(() => sortItems(explorerStore.folders, sortBy === 'size' ? 'name' : sortBy), [explorerStore.folders, sortBy, sortDir])
  const sortedImages = useMemo(() => sortItems(filteredImages, sortBy), [filteredImages, sortBy, sortDir])

  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadLabel, setUploadLabel] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [uploadPercent, setUploadPercent] = useState(0)
  const [copiedId, setCopiedId] = useState(null)

  const [modal, setModal] = useState({
    newFolder: false, renameFolder: false, renameImage: false,
    moveImage: false,
    folderName: '', imageName: '', targetFolderId: null,
    targetItem: null, error: '', loading: false,
    viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '', zipData: null, extension: '', mimeType: '' }
  })

  const totalSizeMB = useMemo(() => {
    const total = explorerStore.images.reduce((a, i) => a + i.size, 0)
    return total === 0 ? '0 B' : formatSize(total)
  }, [explorerStore.images])

  function formatSize(bytes) {
    if (bytes === 0 || !bytes) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${((bytes / 1024).toFixed(1))} KB`
    if (bytes < 1024 * 1024 * 1024) return `${((bytes / 1024 / 1024).toFixed(2))} MB`
    return `${((bytes / 1024 / 1024 / 1024).toFixed(2))} GB`
  }

  function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const buildDashboardPath = (breadcrumb = []) => {
    const suffix = breadcrumb.map(crumb => encodeURIComponent(crumb.name)).join('/')
    return suffix ? `/dashboard/${suffix}` : '/dashboard'
  }

  const getDashboardPathSegments = () => {
    const rawPath = location.pathname.replace(/^\/dashboard\/?/, '')
    if (!rawPath) return []
    return rawPath.split('/').filter(Boolean).map(part => decodeURIComponent(part))
  }

  const navigateToFolder = async (folderId, folderName) => {
    const nextBreadcrumb = await explorerStore.navigateTo(folderId, folderName)
    navigate(buildDashboardPath(nextBreadcrumb), { replace: false })
  }


  const closeModals = () => {
    setModal({
      newFolder: false, renameFolder: false, renameImage: false,
      moveImage: false,
      folderName: '', imageName: '', targetFolderId: null,
      targetItem: null, error: '', loading: false,
      viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '', zipData: null, extension: '', mimeType: '' }
    })
  }

  const handleSelectPersonal = async () => {
    workspaceStore.setCurrentWorkspace(null)
    await navigateToFolder(null, null)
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
      if (explorerStore.currentFolderId === modal.targetItem._id) {
        const nextBreadcrumb = explorerStore.breadcrumb.map(crumb =>
          crumb._id === modal.targetItem._id ? { ...crumb, name: modal.folderName.trim() } : crumb
        )
        useExplorerStore.setState({ breadcrumb: nextBreadcrumb })
        localStorage.setItem('tarcin_breadcrumb', JSON.stringify(nextBreadcrumb))
        navigate(buildDashboardPath(nextBreadcrumb), { replace: true })
      }
      toast.success("Folder renamed")
      closeModals()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to rename folder'
      setModal(prev => ({ ...prev, error: msg, loading: false }))
      toast.error(msg)
    }
  }
  const confirmDeleteFolder = async (folder) => {
    const confirmed = await ask({
        title: 'Delete Folder?',
        message: `Are you sure you want to delete "${folder.name}"? All files inside will also be moved to trash.`,
        confirmText: 'Delete Folder',
        isDanger: true
    })
    if (!confirmed) return

    try {
        await explorerStore.deleteFolder(folder._id)
        toast.success("Folder deleted")
    } catch (err) {
        toast.error(err.response?.data?.message || 'Delete failed')
    }
  }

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
  const confirmDeleteImage = async (image) => {
    const confirmed = await ask({
        title: 'Delete Asset?',
        message: `Are you sure you want to move "${image.originalName}" to trash?`,
        confirmText: 'Delete Asset',
        isDanger: true
    })
    if (!confirmed) return

    try {
        await explorerStore.deleteImage(image._id)
        toast.success("Asset deleted")
    } catch (err) {
        toast.error(err.response?.data?.message || 'Delete failed')
    }
  }
  const submitDelete = async () => {
    // Logic removed - superseded by useConfirmStore
  }

  // Raw CDN URLs are best for use in external projects. Preview URLs are only for the in-app viewer.
  const getPreviewUrl = (asset, isEmbed = false) => {
    if (!asset || !asset.cdnUrl) return asset?.cdnUrl
    
    // Extract userId + filename from the cdnUrl path
    const match = asset.cdnUrl.match(/\/cdn\/([^/]+)\/([^/]+)$/)
    if (match) {
      const baseUrl = asset.cdnUrl.replace(/\/cdn\/.*/, '')
      let url = `${baseUrl}/cdn-info/${match[1]}/${match[2]}`
      if (isEmbed) url += '?embed=1'
      return url
    }
    return asset.cdnUrl
  }

  const copyUrl = (asset, id) => {
    const url = asset?.cdnUrl
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2500)
    })
  }

  const currentCurlPath = useMemo(() => {
    return explorerStore.breadcrumb.map(crumb => encodeURIComponent(crumb.name)).join('/') || 'path/to/folder'
  }, [explorerStore.breadcrumb])

  const curlExamples = useMemo(() => {
    const base = API_BASE_URL.replace(/\/api$/, '')
    const token = newApiToken || 'YOUR_API_TOKEN'
    const workspaceQuery = currentWorkspace?._id ? `?workspaceId=${currentWorkspace._id}` : ''
    const workspaceForm = currentWorkspace?._id ? ` \\\n  -F "workspaceId=${currentWorkspace._id}"` : ''
    const encodedFileName = encodeURIComponent(apiCommandFileName.trim() || 'file.png')
    const filePath = `${currentCurlPath}/${encodedFileName}`

    return {
      upload: `curl -X POST "${base}/api/upload-by-path/${currentCurlPath}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -F "asset=@/path/to/${encodedFileName}"${workspaceForm}`,
      list: `curl "${base}/api/by-path/folders/${currentCurlPath}${workspaceQuery}" \\\n  -H "Authorization: Bearer ${token}"`,
      view: `curl "${base}/api/by-path/assets/${filePath}${workspaceQuery}" \\\n  -H "Authorization: Bearer ${token}"`,
      rename: `curl -X PATCH "${base}/api/by-path/assets/${filePath}${workspaceQuery}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"originalName":"new-name.png"}'`,
      delete: `curl -X DELETE "${base}/api/by-path/assets/${filePath}${workspaceQuery}" \\\n  -H "Authorization: Bearer ${token}"`,
    }
  }, [apiCommandFileName, currentCurlPath, currentWorkspace?._id, newApiToken])

  const fetchApiTokens = async () => {
    setApiTokenLoading(true)
    setApiTokenError('')
    try {
      const { data } = await api.get('/auth/api-tokens')
      setApiTokens(data.tokens || [])
    } catch (err) {
      setApiTokenError(err.response?.data?.message || 'Failed to load API tokens')
    } finally {
      setApiTokenLoading(false)
    }
  }

  const openApiTokens = async () => {
    setShowApiTokens(true)
    setNewApiToken('')
    await fetchApiTokens()
  }

  const generateApiToken = async () => {
    setApiTokenLoading(true)
    setApiTokenError('')
    try {
      const { data } = await api.post('/auth/api-tokens', { name: apiTokenName })
      setNewApiToken(data.token)
      setApiTokens(prev => [data.apiToken, ...prev])
      toast.success('API token generated')
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to generate API token'
      setApiTokenError(msg)
      toast.error(msg)
    } finally {
      setApiTokenLoading(false)
    }
  }

  const revokeApiToken = async (tokenId) => {
    try {
      await api.delete(`/auth/api-tokens/${tokenId}`)
      setApiTokens(prev => prev.filter(token => token._id !== tokenId))
      toast.success('API token revoked')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to revoke token')
    }
  }

  const copyText = (text, message = 'Copied') => {
    navigator.clipboard.writeText(text).then(() => toast.success(message))
  }

  const getDownloadUrl = (asset) => {
    if (!asset || !asset.cdnUrl) return asset?.cdnUrl
    return asset.cdnUrl.replace('/cdn/', '/api/download/')
  }

  const openAsset = async (asset) => {
    const textTypes = ['text/plain', 'application/json', 'application/xml']

    const isConvertible = [
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/csv',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed',
    ].includes(asset.mimeType)

    // Images
    if (asset.type === 'image') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'image', url: asset.cdnUrl, title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: asset.originalName?.split('.').pop() } }))
        return
    }

    // Videos
    if (asset.type === 'video') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'video', url: asset.cdnUrl, title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: asset.originalName?.split('.').pop() } }))
        return
    }

    // PDF — native browser rendering
    if (asset.mimeType === 'application/pdf') {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'pdf', url: asset.cdnUrl, title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: asset.originalName?.split('.').pop() } }))
        return
    }

    // Office Documents — Preview using cdn-info (share page) style
    if (isConvertible) {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'office', url: getPreviewUrl(asset, true), title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: asset.originalName?.split('.').pop() } }))
        return
    }

    // Plain text types
    if (asset.type === 'document' && textTypes.includes(asset.mimeType)) {
        setModal(prev => ({ ...prev, viewer: { isOpen: true, type: 'text', title: asset.originalName, content: 'Loading...', downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: asset.originalName?.split('.').pop() }, loading: true }))
        try {
            const response = await fetch(asset.cdnUrl)
            const text = await response.text()
            setModal(prev => ({ ...prev, viewer: { ...prev.viewer, content: text }, loading: false }))
        } catch (err) {
            setModal(prev => ({ ...prev, viewer: { ...prev.viewer, content: 'Error loading file content.' }, loading: false }))
        }
        return
    }

    // Convertible: docx/xlsx/pptx/zip — use backend convert API
    if (isConvertible) {
        const isZip = ['application/zip', 'application/x-zip-compressed'].includes(asset.mimeType)
        const loadingMsg = isZip ? 'Reading archive...' : 'Converting to browser-friendly format...'

        // Show loading skeleton immediately
        setModal(prev => ({
            ...prev,
            viewer: {
                isOpen: true,
                type: 'converting',
                title: asset.originalName,
                downloadUrl: asset.cdnUrl,
                url: '',
                content: loadingMsg,
                zipData: null,
                mimeType: asset.mimeType,
                extension: asset.originalName?.split('.').pop()
            }
        }))

        try {
            const token = localStorage.getItem('cdn_token')
            const response = await fetch(`${API_BASE_URL}/convert/${asset._id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })

            if (!response.ok) {
                const errJson = await response.json().catch(() => ({}))
                throw new Error(errJson.message || `Server error ${response.status}`)
            }

            const contentType = response.headers.get('content-type') || ''

            if (isZip) {
                // ZIP → JSON file list
                const zipData = await response.json()
                setModal(prev => ({
                    ...prev,
                    viewer: { isOpen: true, type: 'zip', title: asset.originalName, downloadUrl: asset.cdnUrl, zipData }
                }))
            } else if (contentType.includes('application/pdf')) {
                // DOCX/PPTX → PDF
                const blob = await response.blob()
                const blobUrl = URL.createObjectURL(blob)
                setModal(prev => ({
                    ...prev,
                    viewer: { isOpen: true, type: 'pdf', url: blobUrl, title: asset.originalName, downloadUrl: asset.cdnUrl }
                }))
            } else if (contentType.includes('text/html')) {
                // XLSX → HTML
                const html = await response.text()
                setModal(prev => ({
                    ...prev,
                    viewer: { isOpen: true, type: 'html-doc', title: asset.originalName, downloadUrl: asset.cdnUrl, content: html }
                }))
            } else {
                throw new Error('Unexpected response from server')
            }
        } catch (err) {
            console.error('Convert error:', err)
            setModal(prev => ({
                ...prev,
                viewer: {
                    isOpen: true,
                    type: 'error',
                    title: asset.originalName,
                    downloadUrl: asset.cdnUrl,
                    content: err.message || 'Conversion failed',
                }
            }))
        }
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
    // 1. Restore Workspace
    const savedWs = localStorage.getItem('tarcin_current_workspace')
    if (savedWs) {
      try {
        const ws = JSON.parse(savedWs)
        workspaceStore.setCurrentWorkspace(ws)
      } catch (e) {
        console.error("Failed to restore workspace", e)
      }
    }

    const pathSegments = getDashboardPathSegments()
    if (pathSegments.length > 0) {
      explorerStore.resolvePath(pathSegments).catch((err) => {
        console.error("Failed to resolve folder path", err)
        toast.error('Folder path not found')
        navigate('/dashboard', { replace: true })
      })
    } else {
      // 2. Restore Folder/Breadcrumb
      const savedFolderId = localStorage.getItem('tarcin_current_folder')
      const savedBreadcrumb = localStorage.getItem('tarcin_breadcrumb')
      if (savedFolderId && savedBreadcrumb) {
        try {
          const bc = JSON.parse(savedBreadcrumb)
          explorerStore.setState({ currentFolderId: savedFolderId, breadcrumb: bc })
          navigate(buildDashboardPath(bc), { replace: true })
        } catch (e) {
          console.error("Failed to restore folder state", e)
        }
      }

      // 3. Initial Fetch
      explorerStore.fetchContents()
    }

    explorerStore.fetchAllFolders()
    workspaceStore.fetchWorkspaces() // Fetch workspaces explicitly on mount
    authStore.fetchMe()
  }, [])

  useEffect(() => {
    const expectedPath = buildDashboardPath(explorerStore.breadcrumb)
    if (location.pathname === expectedPath) return

    const pathSegments = getDashboardPathSegments()
    explorerStore.resolvePath(pathSegments).catch((err) => {
      console.error("Failed to resolve folder path", err)
      toast.error('Folder path not found')
      navigate(buildDashboardPath(explorerStore.breadcrumb), { replace: true })
    })
  }, [location.pathname, currentWorkspace?._id])

  // 5. Socket Connection & Subscription
  useEffect(() => {
    const token = localStorage.getItem('cdn_token')
    if (!token) return

    const socket = initiateSocketConnection(token)

    const scAssetCreated = (asset) => explorerStore.handleSocketEvent('ASSET_CREATED', asset)
    const scAssetUpdated = (asset) => explorerStore.handleSocketEvent('ASSET_UPDATED', asset)
    const scAssetDeleted = (id) => explorerStore.handleSocketEvent('ASSET_DELETED', id)
    const scFolderCreated = (folder) => explorerStore.handleSocketEvent('FOLDER_CREATED', folder)
    const scFolderUpdated = (folder) => explorerStore.handleSocketEvent('FOLDER_UPDATED', folder)
    const scFolderDeleted = (id) => explorerStore.handleSocketEvent('FOLDER_DELETED', id)
    const scWorkspaceAdded = (ws) => {
        workspaceStore.handleSocketEvent('WORKSPACE_ADDED', ws)
        toast.success(`You've been invited to workspace: ${ws.name}`)
    }
    const scWorkspaceUpdated = (ws) => workspaceStore.handleSocketEvent('WORKSPACE_UPDATED', ws)
    const scWorkspaceRemoved = (id) => {
        const ws = workspaceStore.workspaces.find(w => w._id === id)
        workspaceStore.handleSocketEvent('WORKSPACE_REMOVED', id)
        if (ws) toast.error(`You've been removed from workspace: ${ws.name}`)
        if (workspaceStore.currentWorkspace?._id === id) handleSelectPersonal()
    }
    const scWorkspaceDeleted = (id) => {
        workspaceStore.handleSocketEvent('WORKSPACE_DELETED', id)
        toast.error("A workspace you were in has been deleted")
        if (workspaceStore.currentWorkspace?._id === id) handleSelectPersonal()
    }

    socket.on('ASSET_CREATED', scAssetCreated)
    socket.on('ASSET_UPDATED', scAssetUpdated)
    socket.on('ASSET_DELETED', scAssetDeleted)
    socket.on('FOLDER_CREATED', scFolderCreated)
    socket.on('FOLDER_UPDATED', scFolderUpdated)
    socket.on('FOLDER_DELETED', scFolderDeleted)
    socket.on('WORKSPACE_ADDED', scWorkspaceAdded)
    socket.on('WORKSPACE_UPDATED', scWorkspaceUpdated)
    socket.on('WORKSPACE_REMOVED', scWorkspaceRemoved)
    socket.on('WORKSPACE_DELETED', scWorkspaceDeleted)

    return () => {
      socket.off('ASSET_CREATED', scAssetCreated)
      socket.off('ASSET_UPDATED', scAssetUpdated)
      socket.off('ASSET_DELETED', scAssetDeleted)
      socket.off('FOLDER_CREATED', scFolderCreated)
      socket.off('FOLDER_UPDATED', scFolderUpdated)
      socket.off('FOLDER_DELETED', scFolderDeleted)
      socket.off('WORKSPACE_ADDED', scWorkspaceAdded)
      socket.off('WORKSPACE_UPDATED', scWorkspaceUpdated)
      socket.off('WORKSPACE_REMOVED', scWorkspaceRemoved)
      socket.off('WORKSPACE_DELETED', scWorkspaceDeleted)
      disconnectSocket()
    }
  }, [])

  useEffect(() => {
    const workspaceId = currentWorkspace?._id
    if (workspaceId) {
        joinRoom(workspaceId)
        return () => leaveRoom(workspaceId)
    }
  }, [currentWorkspace?._id])

  // 4. Role Assignment Notification (Member / Viewer)
  useEffect(() => {
    // Only proceed if we have workspaces and user data
    if (workspaceStore.workspaces.length === 0 || !authStore.user) return

    const storageKey = `tarcin_notified_workspaces_v4_${authStore.user?.userId}`
    const notifiedMapStr = localStorage.getItem(storageKey) || '{}'
    let notifiedMap = {}
    try {
      notifiedMap = JSON.parse(notifiedMapStr)
    } catch (e) {
      notifiedMap = {}
    }

    let hasChanged = false
    const currentUserId = authStore.user?.userId
    const eligibleForNotify = []
    workspaceStore.workspaces.forEach(ws => {
      const myMember = ws.members?.find(m => m.userId === currentUserId)
      const myRole = myMember?.role
      
      if ((myRole === 'Member' || myRole === 'Viewer') && notifiedMap[ws._id] !== myRole) {
        eligibleForNotify.push({ ...ws, myRole })
      } 
      else if (notifiedMap[ws._id] !== myRole) {
        notifiedMap[ws._id] = myRole
        hasChanged = true
      }
    })

    if (eligibleForNotify.length > 0) {
      // Sort by createdAt descending to find the latest
      eligibleForNotify.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      
      const latest = eligibleForNotify[0]
      const owner = latest.members?.find(m => m.role === 'Owner')
      const adminName = owner?.user?.username || 'An administrator'
      
      toast((t) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '280px' }}>
          <div style={{ 
            background: '#3b82f6', 
            color: '#fff', 
            borderRadius: '50%', 
            width: '32px', 
            height: '32px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {latest.myRole === 'Viewer' ? <Eye size={18} /> : <User size={18} />}
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>Workspace Access Added</div>
            <div style={{ fontSize: '12px', color: '#4b5563', lineHeight: '1.4' }}>
              <b>{adminName}</b> added you as a <b>{latest.myRole}</b> in <b>{latest.name}</b>
            </div>
          </div>
        </div>
      ), { 
        duration: 7000, 
        position: 'bottom-right',
        style: {
          borderRadius: '10px',
          background: '#fff',
          color: '#333',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          border: '1px solid #e5e7eb'
        }
      })

      // Mark ALL eligible as notified so they don't show up individually
      eligibleForNotify.forEach(ws => {
        notifiedMap[ws._id] = ws.myRole
      })
      hasChanged = true
    }

    if (hasChanged) {
      localStorage.setItem(storageKey, JSON.stringify(notifiedMap))
    }
  }, [workspaceStore.workspaces, authStore.user])

  return (
    <div className={`fm-app ${!uiStore.isSidebarOpen ? 'sidebar-collapsed' : ''}`}>
      {/* ===== Top Bar ===== */}
      <header className="fm-topbar" style={{ position: 'relative' }}>
        <div className="fm-topbar-left">
          <button className="fm-sidebar-toggle" onClick={uiStore.toggleSidebar} title={uiStore.isSidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}>
            <Menu size={18} />
          </button>
          <div className="fm-logo">
            <ImageIcon size={18} /> TarcinCDN2
          </div>
        </div>

        {/* Center Mode Indicator */}
        <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', zIndex: 70 }}>
            {roleDisplay && (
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
            )}
        </div>

        <div className="fm-topbar-right">
          {authStore.isAdmin && (
            <button className="admin-panel-btn" onClick={() => navigate('/admin')}>
              <Shield size={13} /> Admin Panel
            </button>
          )}
          <button className="admin-panel-btn" onClick={openApiTokens}>
            <KeyRound size={13} /> API Tokens
          </button>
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
          {!isViewer && (
              <>
                <button className="fm-ribbon-btn" onClick={openNewFolder}>
                  <FolderPlus size={22} /><span>New Folder</span>
                </button>
                <button className="fm-ribbon-btn" onClick={triggerUpload}>
                  <Upload size={22} /><span>Upload</span>
                </button>
              </>
          )}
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

        {/* Filter & Sort */}
        <div className="fm-ribbon-group">
          <div className="fm-sort-wrap" style={{ display: 'flex', gap: '10px' }}>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="fm-sort-select">
              <option value="all">All Files</option>
              <option value="image">Images</option>
              <option value="video">Videos</option>
              <option value="docs">Docs/Archives</option>
              <option value="pdf">PDFs</option>
              <option value="sheet">Sheets/CSV</option>
              <option value="txt">Text/Code</option>
            </select>
            <div style={{ display: 'flex', alignItems: 'center' }}>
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
            
            
            <button 
              className={`nav-root-card ${!currentWorkspace ? 'active' : ''}`}
              onClick={handleSelectPersonal}
            >
              <div className="root-icon-box">
                <HardDrive size={22} color="#fff" />
              </div>
              <div className="root-info">
                <span className="root-title">Personal Drive</span>
              </div>
            </button>

            {/* Sub-items (Folders) directly under Personal Drive */}
            {!currentWorkspace && explorerStore.allFolders.length > 0 && (
              <div className="fm-sidebar-folders" style={{ marginTop: '4px' }}>
                {explorerStore.allFolders.map(f => (
                  <button key={f._id}
                    className={`fm-tree-item indent ${explorerStore.currentFolderId === f._id ? 'active' : ''}`}
                    onClick={() => navigateToFolder(f._id, f.name)}
                  >
                    {explorerStore.currentFolderId === f._id ? <FolderOpen size={14} /> : <Folder size={14} />}
                    {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <WorkspaceSwitcher onOpenSettings={() => setShowWorkspaceSettings(true)} />

          <div className="fm-sidebar-section" style={{ marginTop: '16px' }}>
            <button className="fm-tree-item" onClick={() => navigate('/trash')}>
              <Trash2 size={16} /> Trash Bin
            </button>
          </div>
          
          <div className="fm-sidebar-card">
            <div className="fm-card-title">
              <Cloud size={16} /> Storage
            </div>
            <div className="fm-storage-bar">
              <div 
                className={`fm-storage-progress ${((authStore.user?.usedBytes || 0) / (authStore.user?.quotaBytes || 1)) >= 0.9 ? 'danger' : ''}`}
                style={{ width: `${Math.min(((authStore.user?.usedBytes || 0) / (authStore.user?.quotaBytes || 1)) * 100, 100)}%` }}
              ></div>
            </div>
            <div className="fm-storage-text" style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
              <strong>{formatSize(authStore.user?.usedBytes)}</strong> used of {formatSize(authStore.user?.quotaBytes)}
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px', opacity: 0.8 }}>
              Includes items in your <span style={{ textDecoration: 'underline', cursor: 'pointer' }} onClick={() => navigate('/trash')}>Trash Bin</span>.
            </div>
          </div>

          <div className="fm-sidebar-stats" style={{ marginTop: 'auto', border: 'none', background: 'transparent', padding: '10px 12px' }}>
            <div className="fm-stat" style={{ fontSize: '12px', color: '#374151', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ImageIcon size={14} style={{ color: '#4b5563' }} /> <span><strong>{explorerStore.images.length}</strong> items</span>
            </div>
            <div className="fm-stat" style={{ fontSize: '12px', color: '#374151', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Folder size={14} style={{ color: '#fbbf24' }} /> <span><strong>{explorerStore.allFolders.length}</strong> folders</span>
            </div>
          </div>
        </aside>

        {/* ===== Main ===== */}
        <main className="fm-main">
          {/* Address Bar */}
          <div className="fm-addressbar">
            <nav className="fm-breadcrumb">
              <ChevronRight size={13} className="fm-crumb-sep" style={{ opacity: 0.3 }} />
              <button className={`fm-crumb ${!explorerStore.currentFolderId ? 'active' : ''}`} onClick={() => navigateToFolder(null, null)}>
                <HardDrive size={12} /> Root
              </button>
              {explorerStore.breadcrumb.map((crumb, i) => (
                <React.Fragment key={crumb._id}>
                  <ChevronRight size={13} className="fm-crumb-sep" />
                  <button className={`fm-crumb ${i === explorerStore.breadcrumb.length - 1 ? 'active' : ''}`} onClick={() => navigateToFolder(crumb._id, crumb.name)}>
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <input ref={fileInputRef} type="file" accept="image/*,video/*,.tif,.tiff,.ico,.heic,.heif,.mp4,.avi,.mov,.wmv,.flv,.mkv,.webm,.3gp,.mpeg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.html,.json,.xml,.zip,.rar,.7z,.tar,.gz" multiple className="hidden" onChange={handleUpload} />

          {/* Content */}
          <div 
            className={`fm-content ${isDragging && !isViewer ? 'drag-over' : ''}`} 
            onDragOver={(e) => { e.preventDefault(); if (!isViewer) setIsDragging(true) }} 
            onDragLeave={() => setIsDragging(false)} 
            onDrop={(e) => { e.preventDefault(); if (!isViewer) handleDrop(e) }}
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
                        <div key={folder._id} className="fm-icon-item fm-icon-folder" onDoubleClick={() => navigateToFolder(folder._id, folder.name)}>
                        <FolderIcon size={folderIconSize} />
                        <span className="fm-icon-label" title={folder.name}>{folder.name}</span>
                        {!isViewer && (
                            <div className="fm-icon-actions">
                                <button className="fm-icon-btn" onClick={(e) => { e.stopPropagation(); openRenameFolder(folder) }} title="Rename"><Pencil size={12} /></button>
                                <button className="fm-icon-btn danger" onClick={(e) => { e.stopPropagation(); confirmDeleteFolder(folder) }} title="Delete"><Trash2 size={12} /></button>
                            </div>
                        )}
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
                                    <FileIcon 
                                        extension={image.originalName?.split('.').pop()} 
                                        mimeType={image.mimeType} 
                                        size={folderIconSize * 0.9} 
                                    />
                                </div>
                            ) : (
                                <img src={image.cdnUrl} alt={image.originalName} loading="lazy" />
                            )}
                            <div className="fm-icon-thumb-overlay">
                                <button className="fm-overlay-btn" onClick={() => openAsset(image)} title="Open / Preview">
                                    <Eye size={14} />
                                </button>
                            </div>
                            {image.type === 'video' && <div className="fm-video-badge"><Film size={10} /></div>}
                        </div>
                        <span className="fm-icon-label" title={image.originalName}>{image.originalName}</span>
                        <button className={`fm-copy-url-btn ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image, image._id)}>
                            {copiedId === image._id ? <Check size={11} /> : <Link2 size={11} />}
                            {copiedId === image._id ? 'Copied!' : 'Copy URL'}
                        </button>
                        {!isViewer && (
                            <div className="fm-icon-actions">
                                <button className="fm-icon-btn" onClick={() => openRenameImage(image)} title="Rename"><Pencil size={12} /></button>
                                <button className="fm-icon-btn" onClick={() => openMoveImage(image)} title="Move"><FolderInput size={12} /></button>
                                <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)} title="Delete"><Trash2 size={12} /></button>
                            </div>
                        )}
                        </div>
                    ))}
                    </div>
                )}

                {/* ===== LIST view ===== */}
                {viewMode === 'list' && (
                    <div className="fm-listview">
                    {sortedFolders.map(folder => (
                        <div key={folder._id} className="fm-listview-item fm-listview-folder" onDoubleClick={() => navigateToFolder(folder._id, folder.name)}>
                        <FolderIcon size={20} />
                        <span className="fm-listview-name">{folder.name}</span>
                        <div className="fm-listview-actions">
                            {!isViewer && <button className="fm-icon-btn" onClick={(e) => { e.stopPropagation(); openRenameFolder(folder) }}><Pencil size={12} /></button>}
                            {!isViewer && <button className="fm-icon-btn danger" onClick={(e) => { e.stopPropagation(); confirmDeleteFolder(folder) }}><Trash2 size={12} /></button>}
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
                                    <FileIcon 
                                        extension={image.originalName?.split('.').pop()} 
                                        mimeType={image.mimeType} 
                                        size={18} 
                                    />
                                </div>
                            ) : (
                                <img src={image.cdnUrl} alt={image.originalName} loading="lazy" />
                            )}
                        </div>
                        <span className="fm-listview-name">{image.originalName}</span>
                        <div className="fm-listview-actions">
                            <button className={`fm-copy-url-btn fm-copy-url-btn--sm ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image, image._id)}>
                                {copiedId === image._id ? <Check size={10} /> : <Link2 size={10} />} {copiedId === image._id ? 'Copied!' : 'Copy URL'}
                            </button>
                            <button className="fm-icon-btn" onClick={() => openAsset(image)} title="Open">
                                <Eye size={13} />
                            </button>
                            {!isViewer && (
                                <>
                                    <button className="fm-icon-btn" onClick={() => openRenameImage(image)}><Pencil size={12} /></button>
                                    <button className="fm-icon-btn" onClick={() => openMoveImage(image)}><FolderInput size={12} /></button>
                                    <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)}><Trash2 size={12} /></button>
                                </>
                            )}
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
                            <tr key={folder._id} className="fm-table-row" onDoubleClick={() => navigateToFolder(folder._id, folder.name)}>
                            <td className="fm-name-cell">
                                <FolderIcon size={18} />
                                {folder.name}
                            </td>
                            <td><span className="fm-badge">Folder</span></td>
                            <td>—</td>
                            <td>{formatDate(folder.createdAt)}</td>
                            <td>—</td>
                            <td className="fm-actions-cell">
                                {!isViewer && <button className="fm-icon-btn" onClick={() => openRenameFolder(folder)}><Pencil size={13} /></button>}
                                {!isViewer && <button className="fm-icon-btn danger" onClick={() => confirmDeleteFolder(folder)}><Trash2 size={13} /></button>}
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
                                            <FileIcon 
                                                extension={image.originalName?.split('.').pop()} 
                                                mimeType={image.mimeType} 
                                                size={18} 
                                            />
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
                                <button className={`fm-copy-url-btn fm-copy-url-btn--sm ${copiedId === image._id ? 'copied' : ''}`} onClick={() => copyUrl(image, image._id)}>
                                    {copiedId === image._id ? <Check size={10} /> : <Link2 size={10} />} {copiedId === image._id ? 'Copied!' : 'URL'}
                                </button>
                                </div>
                            </td>
                            <td className="fm-actions-cell">
                                <button className="fm-icon-btn" onClick={() => openAsset(image)} title="Open">
                                    <Eye size={13} />
                                </button>
                                {!isViewer && (
                                    <>
                                        <button className="fm-icon-btn" onClick={() => openRenameImage(image)}><Pencil size={13} /></button>
                                        <button className="fm-icon-btn" onClick={() => openMoveImage(image)}><FolderInput size={13} /></button>
                                        <button className="fm-icon-btn danger" onClick={() => confirmDeleteImage(image)}><Trash2 size={13} /></button>
                                    </>
                                )}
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
      {showWorkspaceSettings && <WorkspaceSettingsModal onClose={() => setShowWorkspaceSettings(false)} />}

      {showApiTokens && (
        <div className="fm-modal-overlay" onClick={() => setShowApiTokens(false)}>
          <div
            className="fm-modal"
            style={{ width: '760px', maxWidth: '94vw', maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fm-modal-titlebar" style={{ flexShrink: 0 }}><KeyRound size={16} /><h3>API Tokens</h3></div>
            <div className="fm-modal-body" style={{ display: 'grid', gap: '14px', overflowY: 'auto', minHeight: 0 }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input value={apiTokenName} onChange={(e) => setApiTokenName(e.target.value)} className="fm-modal-input" placeholder="Token name" />
                <button className="fm-btn fm-btn-primary" onClick={generateApiToken} disabled={apiTokenLoading}>
                  {apiTokenLoading && <Loader2 size={13} className="spin" />} Generate
                </button>
              </div>

              {newApiToken && (
                <div style={{ border: '1px solid #dbeafe', background: '#eff6ff', borderRadius: '8px', padding: '12px', display: 'grid', gap: '10px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>Copy this token now. It will not be shown again.</div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input className="fm-modal-input" value={newApiToken} readOnly />
                    <button className="fm-btn fm-btn-ghost" onClick={() => copyText(newApiToken, 'Token copied')}>
                      <Copy size={13} /> Copy
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>Curl helper for this folder</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    Current UI folder: /dashboard/{currentCurlPath === 'path/to/folder' ? '' : currentCurlPath}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px', lineHeight: 1.45 }}>
                    In delete/view/rename URLs, the first <b>/assets/</b> after <b>/api/by-path/</b> means "asset endpoint"; the next path is your folder name.
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#374151', marginBottom: '5px' }}>Folder path</div>
                    <input className="fm-modal-input" value={currentCurlPath} readOnly />
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#374151', marginBottom: '5px' }}>File name for view / rename / delete</div>
                    <input className="fm-modal-input" value={apiCommandFileName} onChange={(e) => setApiCommandFileName(e.target.value)} placeholder="v2.png" />
                  </div>
                </div>

                {[
                  ['Upload file', curlExamples.upload],
                  ['List folder', curlExamples.list],
                  ['View file info', curlExamples.view],
                  ['Rename file', curlExamples.rename],
                  ['Delete file', curlExamples.delete],
                ].map(([label, command]) => (
                  <div key={label} style={{ display: 'grid', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>{label}</span>
                      <button className="fm-btn fm-btn-ghost fm-btn-sm" onClick={() => copyText(command, `${label} curl copied`)}>
                        <Copy size={13} /> Copy
                      </button>
                    </div>
                    <pre style={{ margin: 0, padding: '12px', borderRadius: '8px', background: '#111827', color: '#f9fafb', overflowX: 'auto', fontSize: '12px', lineHeight: 1.5 }}>{command}</pre>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#374151' }}>Active tokens</div>
                {apiTokenError && <p className="fm-modal-error"><AlertCircle size={13} />{apiTokenError}</p>}
                {apiTokenLoading && apiTokens.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}><Loader2 size={13} className="spin" /> Loading tokens...</div>
                ) : apiTokens.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No API tokens yet.</div>
                ) : (
                  <div className="fm-listview" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                    {apiTokens.map(token => (
                      <div key={token._id} className="fm-listview-item">
                        <KeyRound size={16} />
                        <span className="fm-listview-name">
                          {token.name}
                          <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)' }}>
                            {token.tokenPrefix} created {formatDate(token.createdAt)}
                            {token.lastUsedAt ? `, last used ${formatDate(token.lastUsedAt)}` : ''}
                          </span>
                        </span>
                        <button className="fm-icon-btn danger" onClick={() => revokeApiToken(token._id)} title="Revoke">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="fm-modal-footer" style={{ flexShrink: 0 }}>
              <button className="fm-btn fm-btn-primary" onClick={() => setShowApiTokens(false)}>Done</button>
            </div>
          </div>
        </div>
      )}
      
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
      {/* Universal Asset Viewer Modal */}
      {modal.viewer?.isOpen && (
        <div className="fm-modal-overlay" onClick={closeModals} style={{ backdropFilter: 'blur(4px)', background: 'rgba(0,0,0,0.6)' }}>
          <div className="fm-modal" style={{ width: '90%', maxWidth: '1000px', height: '85vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="fm-modal-titlebar" style={{ background: '#f8f9fa', borderBottom: '1px solid #e5e5e5', display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                   <FileIcon size={20} mimeType={modal.viewer.mimeType} extension={modal.viewer.extension} />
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

              {/* Converting / loading spinner */}
              {modal.viewer.type === 'converting' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', color: 'var(--text-muted)' }}>
                    <Loader2 size={36} className="spin" style={{ color: 'var(--primary)' }} />
                    <span style={{ fontSize: '14px' }}>{modal.viewer.content}</span>
                  </div>
              )}

              {/* Conversion error */}
              {modal.viewer.type === 'error' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: '#d93025', padding: '32px', textAlign: 'center' }}>
                    <AlertCircle size={36} />
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>Preview unavailable</div>
                    <div style={{ fontSize: '12px', opacity: 0.8, maxWidth: '400px' }}>{modal.viewer.content}</div>
                    <a href={modal.viewer.downloadUrl} download={modal.viewer.title}
                       className="fm-btn fm-btn-primary" style={{ marginTop: '8px', textDecoration: 'none', fontSize: '13px' }}>
                      Download instead
                    </a>
                  </div>
              )}

              {/* XLSX → HTML viewer */}
              {modal.viewer.type === 'html-doc' && (
                  <iframe
                    srcDoc={modal.viewer.content}
                    style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
                    title={modal.viewer.title}
                    sandbox="allow-scripts"
                  />
              )}

              {/* ZIP file list viewer */}
              {modal.viewer.type === 'zip' && modal.viewer.zipData && (
                  <div style={{ width: '100%', height: '100%', overflow: 'auto', background: '#fff', textAlign: 'left' }}>
                    {/* ZIP header/summary */}
                    <div style={{
                      padding: '12px 20px', background: '#f8f9fa', borderBottom: '1px solid #e5e5e5',
                      display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12px', color: '#555'
                    }}>
                      <FileIcon size={18} mimeType="application/zip" />
                      <span style={{ fontWeight: 600, color: '#202124' }}>Contents of {modal.viewer.zipData.filename}</span>
                      <span style={{ marginLeft: '8px', opacity: 0.7 }}>({modal.viewer.zipData.totalEntries} items, {formatSize(modal.viewer.zipData.totalSize)} total)</span>
                    </div>
                    {/* File entries */}
                    <div style={{ padding: '8px 0' }}>
                      {modal.viewer.zipData.entries.map((entry, idx) => (
                        <div key={idx} style={{
                          display: 'flex', alignItems: 'center', gap: '10px',
                          padding: '6px 20px', borderBottom: '1px solid #f0f0f0',
                          fontSize: '13px', color: entry.isDirectory ? '#1a73e8' : '#202124',
                          background: idx % 2 === 0 ? '#fff' : '#fafafa'
                        }}>
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '20px' }}>
                            {entry.isDirectory ? (
                              <Folder size={16} color="#1a73e8" />
                            ) : (
                              <FileIcon size={16} extension={entry.name?.split('.').pop()} />
                            )}
                          </span>
                          <span style={{ flex: 1, wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '12px' }}>{entry.name}</span>
                          {!entry.isDirectory && (
                            <span style={{ fontSize: '11px', color: '#888', whiteSpace: 'nowrap', minWidth: '60px', textAlign: 'right' }}>
                              {formatSize(entry.size)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardView
