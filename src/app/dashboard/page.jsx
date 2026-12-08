"use client"
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CloseIcon from '@mui/icons-material/Close';
import HistoryIcon from '@mui/icons-material/History';
import NotificationsIcon from '@mui/icons-material/Notifications';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ShieldIcon from '@mui/icons-material/Shield';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import LogoutIcon from '@mui/icons-material/Logout';
import StorageIcon from '@mui/icons-material/Storage';
import StarIcon from '@mui/icons-material/Star';
import GroupIcon from '@mui/icons-material/Group';
import DeleteIcon from '@mui/icons-material/Delete';
import WorkIcon from '@mui/icons-material/Work';
import AddIcon from '@mui/icons-material/Add';
import UploadIcon from '@mui/icons-material/Upload';
import FolderIcon from '@mui/icons-material/Folder';
import CodeIcon from '@mui/icons-material/Code';
import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import ArchiveIcon from '@mui/icons-material/Archive';
import TuneIcon from '@mui/icons-material/Tune';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ViewListIcon from '@mui/icons-material/ViewList';
import TableViewIcon from '@mui/icons-material/TableView';
import CheckIcon from '@mui/icons-material/Check';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import TitleIcon from '@mui/icons-material/Title';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import SettingsIcon from '@mui/icons-material/Settings';
import DescriptionIcon from '@mui/icons-material/Description';
import FilterListIcon from '@mui/icons-material/FilterList';
import ImageIcon from '@mui/icons-material/Image';
import VideoLibraryIcon from '@mui/icons-material/VideoLibrary';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ArticleIcon from '@mui/icons-material/Article';
import InboxIcon from '@mui/icons-material/Inbox';
import UndoIcon from '@mui/icons-material/Undo';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import MovieIcon from '@mui/icons-material/Movie';
import VisibilityIcon from '@mui/icons-material/Visibility';
import LinkIcon from '@mui/icons-material/Link';
import CreateNewFolderIcon from '@mui/icons-material/CreateNewFolder';
import ErrorIcon from '@mui/icons-material/Error';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import CloudIcon from '@mui/icons-material/Cloud';
import DriveFolderUploadIcon from '@mui/icons-material/DriveFolderUpload';
import AssessmentIcon from '@mui/icons-material/Assessment';
import CategoryIcon from '@mui/icons-material/Category';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import LockIcon from '@mui/icons-material/Lock';
import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react'
import AdvancedSearchModal from '../../components/AdvancedSearchModal';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { createPortal } from 'react-dom'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

const CloudAlertIcon = ({ sx, className }) => (
  <svg viewBox="0 0 24 24" width={sx?.fontSize || 24} height={sx?.fontSize || 24} className={className} style={{...sx}}>
    <path fill="currentColor" d="M12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6m0-2C9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96C18.67 6.59 15.64 4 12 4" />
    <path fill="currentColor" d="M11 8h2v5h-2zM11 14h2v2h-2z" />
  </svg>
)

const CloudLockIcon = ({ sx, className }) => (
  <svg viewBox="0 0 24 24" width={sx?.fontSize || 24} height={sx?.fontSize || 24} className={className} style={{...sx}}>
    <path fill="currentColor" d="M12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6m0-2C9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96C18.67 6.59 15.64 4 12 4" />
    <path fill="currentColor" d="M14 11v-1.5c0-1.1-.9-2-2-2s-2 .9-2 2V11H9v5h6v-5h-1zm-1 0h-2v-1.5c0-.55.45-1 1-1s1 .45 1 1V11z" />
  </svg>
)

import { useAuthStore } from '../../stores/useAuthStore'
import { useExplorerStore } from '../../stores/useExplorerStore'
import { useWorkspaceStore } from '../../stores/useWorkspaceStore'
import { useShallow } from 'zustand/react/shallow'
import { useUIStore } from '../../stores/useUIStore'
import { useConfirmStore } from '../../stores/useConfirmStore'
import { useTrashStore } from '../../stores/useTrashStore'
import { useNotificationStore } from '../../stores/useNotificationStore'
import { useClipboardStore } from '../../stores/useClipboardStore'
import { useMarqueeSelection } from '../../hooks/useMarqueeSelection'
import { useAnalyticsDB } from '../../hooks/useAnalyticsDB'
import dynamic from 'next/dynamic'

const NotificationModal = dynamic(() => import('../../components/NotificationModal'), { ssr: false })
const WorkspaceSettingsModal = dynamic(() => import('../../components/WorkspaceSettingsModal'), { ssr: false })
const WorkspaceSwitcher = dynamic(() => import('../../components/WorkspaceSwitcher'), { ssr: false })
import FileIcon from '../../components/FileIcon.jsx'
import ClientOnly from '../../components/ClientOnly'
import './dashboard.css'

import toast from 'react-hot-toast'
import api from '../../api/axios'
import { initiateSocketConnection, disconnectSocket, joinRoom, leaveRoom } from '../../api/socket'
import { API_BASE_URL } from '../../config/env'
import { compareNaturalValues } from '../../utils/naturalSort'

const PDFViewer = dynamic(() => import('../../components/PDFViewer'), {
  ssr: false,
  loading: () => <div style={{ padding: '20px', color: '#64748b', textAlign: 'center' }}>Loading PDF Engine...</div>
});

import CircularProgress from '@mui/material/CircularProgress';

const DEFAULT_ADVANCED_FILTERS = Object.freeze({
  type: 'Any',
  location: 'Anywhere',
  dateModified: 'Any time',
  contentQuery: '',
})

function appendUrlParams(url, params = {}) {
  const [base, hash] = String(url || '').split('#')
  const search = new URLSearchParams(params)
  return `${base}${base.includes('?') ? '&' : '?'}${search.toString()}${hash ? `#${hash}` : ''}`
}

function normalizeAssetUrl(url) {
  if (!url || typeof window === 'undefined') return url
  if (/^https?:\/\//i.test(url)) return url
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`
}

function getInlineAssetUrl(url, updatedAt) {
  const normalized = normalizeAssetUrl(url)
  if (!normalized) return normalized
  const versionParam = updatedAt ? `&v=${new Date(updatedAt).getTime()}` : ''
  return `${normalized}${normalized.includes('?') ? '&' : '?'}inline=1${versionParam}`
}



// Pagination counts are dynamic based on sidebarOpen state (see Dashboard component)

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function formatDate(d) {
  if (!d) return '—'
  const diff = (Date.now() - new Date(d)) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function useSmoothLoading(isLoading, options = {}) {
  const { delay = 140, minDuration = 180 } = options
  const [visible, setVisible] = useState(false)
  const shownAtRef = useRef(0)

  useEffect(() => {
    let delayTimer
    let hideTimer

    if (isLoading) {
      delayTimer = window.setTimeout(() => {
        shownAtRef.current = Date.now()
        setVisible(true)
      }, delay)
    } else if (visible) {
      const elapsed = Date.now() - shownAtRef.current
      hideTimer = window.setTimeout(() => {
        setVisible(false)
      }, Math.max(minDuration - elapsed, 0))
    }

    return () => {
      if (delayTimer) window.clearTimeout(delayTimer)
      if (hideTimer) window.clearTimeout(hideTimer)
    }
  }, [delay, isLoading, minDuration, visible])

  return visible
}

function Pagination({ current, total, onChange }) {
  if (total <= 1) return null
  const pages = []
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - current) <= 1) pages.push(i)
    else if (pages[pages.length - 1] !== '…') pages.push('…')
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <button onClick={() => onChange(Math.max(1, current - 1))} disabled={current === 1} style={pgBtnStyle(false, current === 1)}><ChevronLeftIcon sx={{ fontSize: 14 }} /></button>
      {pages.map((p, i) => p === '…'
        ? <span key={`e${i}`} style={{ color: '#4b6492', padding: '0 4px', fontSize: '13px' }}>…</span>
        : <button key={p} onClick={() => onChange(p)} style={pgBtnStyle(p === current, false)}>{p}</button>
      )}
      <button onClick={() => onChange(Math.min(total, current + 1))} disabled={current === total} style={pgBtnStyle(false, current === total)}><ChevronRightIcon sx={{ fontSize: 14 }} /></button>

    </div>
  )
}

function pgBtnStyle(active, disabled) {
  return {
    width: '28px', height: '28px', borderRadius: '6px', border: 'none',
    background: active ? '#2563eb' : 'transparent',
    color: disabled ? '#cbd5e1' : active ? '#fff' : '#475569',
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '13px', fontWeight: active ? 700 : 400, transition: 'all 0.15s',
  }
}

// ── Dropdown wrapper that auto-closes on outside click ────────────────────────
function DropdownWrapper({ id, active, setActive, trigger, children, align = 'right', wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!active) return
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setActive(null) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [active, setActive])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {trigger}
      {active && (
        <div className={`tcdn-dropdown${wide ? ' tcdn-dropdown-wide' : ''}`} style={{ [align === 'right' ? 'right' : 'left']: 0 }}>
          {children}
        </div>
      )}

    </div>
  )
}

// ── Context Menu wrapper ──────────────────────────────────────────────────────
function CtxMenu({ id, active, setActive, trigger, children }) {
  return (
    <DropdownMenu.Root open={active === id} onOpenChange={(open) => setActive(open ? id : null)} modal={false}>
      <DropdownMenu.Trigger asChild>
        {trigger}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="tcdn-ctx-menu"
          sideOffset={4}
          align="end"
          style={{ zIndex: 9999 }}
        >
          {React.Children.map(children, child => {
            if (!child) return null;
            if (child.props && child.props.className === 'tcdn-ctx-divider') {
              return <DropdownMenu.Separator className="tcdn-ctx-divider" />;
            }
            return (
              <DropdownMenu.Item asChild>
                {child}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ─── MAIN COMPONENT ──────────────────────────────────────────────────────────
const DashboardView = () => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const authStore = useAuthStore(useShallow(state => ({ user: state.user, isAdmin: state.isAdmin, logout: state.logout, fetchMe: state.fetchMe, isLoggedIn: state.isLoggedIn, isInitializing: state.isInitializing, initializeAuth: state.initializeAuth })))
  const explorerStore = useExplorerStore(useShallow(state => ({ folders: state.folders, images: state.images, breadcrumb: state.breadcrumb, currentFolderId: state.currentFolderId, loading: state.loading, navigateTo: state.navigateTo, uploadImage: state.uploadImage, fetchContents: state.fetchContents, createFolder: state.createFolder, renameFolder: state.renameFolder, deleteFolder: state.deleteFolder, renameImage: state.renameImage, replaceImage: state.replaceImage, moveImage: state.moveImage, deleteImage: state.deleteImage, fetchAllFolders: state.fetchAllFolders, resolvePath: state.resolvePath, handleSocketEvent: state.handleSocketEvent, allFolders: state.allFolders, selectedIds: state.selectedIds, setSelectedIds: state.setSelectedIds, clearSelectedIds: state.clearSelectedIds, toggleSelectedId: state.toggleSelectedId })))
  const workspaceStore = useWorkspaceStore(useShallow(state => ({ workspaces: state.workspaces, currentWorkspace: state.currentWorkspace, setCurrentWorkspace: state.setCurrentWorkspace, fetchWorkspaces: state.fetchWorkspaces, handleSocketEvent: state.handleSocketEvent })))
  const ask = useConfirmStore(state => state.ask)
  const trashStore = useTrashStore(useShallow(state => ({ trashedFolders: state.trashedFolders, trashedImages: state.trashedImages, loading: state.loading, fetchTrash: state.fetchTrash, emptyTrash: state.emptyTrash, restoreItem: state.restoreItem, permanentDelete: state.permanentDelete, bulkRestoreItems: state.bulkRestoreItems, bulkPermanentDelete: state.bulkPermanentDelete })))
  const notificationStore = useNotificationStore(useShallow(state => ({ notifications: state.notifications, fetchNotifications: state.fetchNotifications, addNotification: state.addNotification })))
  const clipboardStore = useClipboardStore(useShallow(state => ({ clipboard: state.clipboard, setClipboard: state.setClipboard, clearClipboard: state.clearClipboard })))
  const mainContentRef = useRef(null);
  const { selectionBox, isDragging: isMarqueeDragging, handleMouseDown } = useMarqueeSelection(mainContentRef);
  const [showNotifications, setShowNotifications] = useState(false)
  const [contextMenu, setContextMenu] = useState(null) // { x, y, type: 'asset'|'empty', target: assetObj }

  useEffect(() => {
    const closeMenu = () => setContextMenu(null)
    window.addEventListener('click', closeMenu)
    return () => {
      window.removeEventListener('click', closeMenu)
    }
  }, [])

  const handlePaste = async () => {
    if (!clipboardStore.clipboard || !['copy', 'cut'].includes(clipboardStore.clipboard.action)) return
    const destWorkspace = workspaceStore.currentWorkspace || null
    const destFolder = explorerStore.currentFolderId || null
    const items = clipboardStore.clipboard.items || [];
    
    // Check if we are pasting into the EXACT SAME folder and workspace. 
    // It's allowed for individual assets in backend if handled properly, but our backend duplicate check currently prevents it 
    // if src == dest. We'll bypass the frontend block for batch since it might have mixed sources.

    if (items.length === 0) return;

    try {
      if (clipboardStore.clipboard.action === 'cut') {
        const pastePromise = Promise.all(
          items.map(item => api.patch(`/images/${item._id}/move`, { folderId: destFolder }))
        )

        toast.promise(pastePromise, {
          loading: items.length > 1 ? `Moving ${items.length} items...` : 'Moving item...',
          success: items.length > 1 ? `Moved ${items.length} items successfully` : 'Moved successfully',
          error: (err) => err.response?.data?.message || 'Failed to move'
        })

        await pastePromise
        await explorerStore.fetchContents()
        clipboardStore.clearClipboard()
        explorerStore.clearSelectedIds()
        return
      }

      const pastePromise = api.post(`/images/copy-batch`, {
        assetIds: items.map(item => item._id),
        folderId: destFolder,
        workspaceId: destWorkspace
      });
      
      toast.promise(pastePromise, {
        loading: items.length > 1 ? `Pasting ${items.length} items...` : 'Pasting item...',
        success: items.length > 1 ? `Pasted ${items.length} items successfully` : 'Pasted successfully',
        error: (err) => err.response?.data?.message || 'Failed to paste'
      });

      const res = await pastePromise;
      // Inject all newly copied assets
      if (res.data.images && Array.isArray(res.data.images)) {
        res.data.images.forEach(img => {
          explorerStore.handleSocketEvent('ASSET_CREATED', img);
        });
      }
      authStore.fetchMe(); // refresh quota
      clipboardStore.clearClipboard();
      explorerStore.clearSelectedIds();
    } catch (err) {
      // Error handled by toast.promise
    }
  }

  const getContextAssetItems = (target) => {
    const allItems = [...explorerStore.images, ...explorerStore.folders]
    const selectedItems = explorerStore.selectedIds.length > 1
      ? explorerStore.selectedIds.map(id => allItems.find(i => i._id === id)).filter(Boolean)
      : [target]

    return selectedItems.filter(item => item?.mimeType)
  }

  const deleteContextAssets = async (items) => {
    if (!items.length) return
    const isMulti = items.length > 1
    const topFiles = analyticsData.filter(img => img.views > 0).slice(0, 10)
    const isTop10 = items.some(item => topFiles.some(img => img._id === item._id))
    const ok = await ask({
      title: isMulti ? 'Delete Files?' : 'Delete Asset?',
      message: isTop10
        ? (isMulti ? `One or more selected files are among your most used assets. Move ${items.length} files to trash?` : `WARNING: This is one of your most used assets! Move "${items[0].originalName}" to trash?`)
        : (isMulti ? `Move ${items.length} files to trash?` : `Move "${items[0].originalName}" to trash?`),
      confirmText: 'Delete',
      isDanger: true,
    })
    if (!ok) return

    try {
      await Promise.all(items.map(item => explorerStore.deleteImage(item._id)))
      setFavourites(p => {
        const ids = new Set(items.map(item => item._id))
        const next = p.filter(f => !ids.has(f._id))
        const userId = authStore.user?.userId || authStore.user?._id
        if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next))
        return next
      })
      explorerStore.clearSelectedIds()
      toast.success(isMulti ? 'Deleted selected files' : 'Deleted')
    } catch {
      toast.error('Delete failed')
    }
  }

  // ── Auth Initialization Guard ─────────────────────────────────────────────
  // Step 1: On first client mount, read localStorage and flip isInitializing → false.
  useEffect(() => {
    authStore.initializeAuth()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Step 2: Once initialization is done, redirect to /login only if not authenticated.
  // This prevents the premature redirect that occurs during SSR/hydration.
  useEffect(() => {
    if (authStore.isInitializing) return
    if (!authStore.isLoggedIn) {
      router.replace('/login')
    }
  }, [authStore.isInitializing, authStore.isLoggedIn]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Drag & Drop ─────────────────────────────────────────────────────────────

  const currentWorkspace = workspaceStore.currentWorkspace
  const myRole = currentWorkspace?.members?.find(m => m.userId === authStore.user?.userId)?.role
  const isViewer = currentWorkspace && myRole === 'Viewer'

  // ── UI State ────────────────────────────────────────────────────────────────
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const FOLDERS_PER_PAGE = sidebarOpen ? 10 : 12;
  const FILES_PER_PAGE = sidebarOpen ? 15 : 18;
  
  const [activeDropdown, setActiveDropdown] = useState(null) // 'new' | 'sort' | null
  const [activeCtx, setActiveCtx] = useState(null) // item _id for context menus
  const [showProfileDD, setShowProfileDD] = useState(false)
  const [showWorkspaceSettings, setShowWorkspaceSettings] = useState(false)
  const [workspaceSettingsInitialTab, setWorkspaceSettingsInitialTab] = useState('general')
  const [showFavourites, setShowFavourites] = useState(false)
  const [showRecent, setShowRecent] = useState(false)
  const [showTrash, setShowTrash] = useState(false)
  const [showSharedWorkspaces, setShowSharedWorkspaces] = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [showStorageRequests, setShowStorageRequests] = useState(false)
  const [storageRequestsData, setStorageRequestsData] = useState([])
  const [dismissedRequests, setDismissedRequests] = useState([])
  useEffect(() => {
    try {
      const stored = localStorage.getItem('tcdn_dismissed_requests');
      if (stored) setDismissedRequests(JSON.parse(stored));
    } catch (e) {}
  }, [])
  const [analyticsTab, setAnalyticsTab] = useState('all');
  const [analyticsSearch, setAnalyticsSearch] = useState('')
  const [analyticsSearchResults, setAnalyticsSearchResults] = useState(null)
  const [recentSearch, setRecentSearch] = useState('')
  const [analyticsData, setAnalyticsData] = useState([])
  const { ready: dbReady, initialising: dbInitialising, topFiles, allFiles: dbAllFiles, typeBreakdown, insights, searchFiles: dbSearchFiles } = useAnalyticsDB(analyticsData);
  const [favourites, setFavourites] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const saveSearchToHistory = (query) => {
    if (!query || !query.trim()) return;
    const trimmed = query.trim();
    setSearchHistory(prev => {
      const updated = [trimmed, ...prev.filter(q => q !== trimmed)].slice(0, 5);
      localStorage.setItem('tcdn_search_history', JSON.stringify(updated));
      return updated;
    });
  };
  const clearSearchHistory = () => {
    localStorage.removeItem('tcdn_search_history');
    setSearchHistory([]);
    setIsSearchFocused(false);
  };
  const [favSearch, setFavSearch] = useState('');
  const [trashSearch, setTrashSearch] = useState('');
  const [workspaceSearch, setWorkspaceSearch] = useState('');
  const [searchHistory, setSearchHistory] = useState([])
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState({ ...DEFAULT_ADVANCED_FILTERS })
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false)

  // ── API Tokens ───────────────────────────────────────────────────────────────
  const [showApiTokens, setShowApiTokens] = useState(false)
  const [apiTokens, setApiTokens] = useState([])
  const [apiTokenName, setApiTokenName] = useState('CLI token')
  const [apiCommandFileName, setApiCommandFileName] = useState('file.png')
  const [newApiToken, setNewApiToken] = useState('')
  const [apiTokenLoading, setApiTokenLoading] = useState(false)
  const [apiTokenError, setApiTokenError] = useState('')

  // ── View / Sort ─────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState('medium')
  const [sortBy, setSortByState] = useState('name')
  const [sortDir, setSortDir] = useState('asc')
  const [filterType, setFilterType] = useState('all')

  // ── Pagination ───────────────────────────────────────────────────────────────
  const [folderPage, setFolderPage] = useState(1)
  const [filePage, setFilePage] = useState(1)

  // ── Upload ───────────────────────────────────────────────────────────────────
  const fileInputRef = useRef(null)
  const folderInputRef = useRef(null)
  const skipNextPathResolveRef = useRef(false)
  const prevHasAdvancedSearchRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [storageModal, setStorageModal] = useState({ isOpen: false, amountMB: 100, reason: '' })
  const [isRequestingStorage, setIsRequestingStorage] = useState(false)
  const [adminStorageAction, setAdminStorageAction] = useState({ reqId: null, action: null })
  const [adminStorageQuota, setAdminStorageQuota] = useState('')
  const [adminStorageReason, setAdminStorageReason] = useState('')
  const [adminStorageProcessing, setAdminStorageProcessing] = useState(false)
  const [uploadLabel, setUploadLabel] = useState('')
  const [uploadPercent, setUploadPercent] = useState(0)
  const [copiedId, setCopiedId] = useState(null)
  const [selectedTrashKeys, setSelectedTrashKeys] = useState([])
  const [trashBulkProcessing, setTrashBulkProcessing] = useState(false)

  const openWorkspaceSettingsModal = useCallback((tab = 'general') => {
    setWorkspaceSettingsInitialTab(tab)
    setShowWorkspaceSettings(true)
  }, [])

  const openStorageRequestModal = useCallback(() => {
    setStorageModal({ isOpen: true, amountMB: 100, reason: '' })
  }, [])

  const closeStorageRequestModal = useCallback(() => {
    setStorageModal({ isOpen: false, amountMB: 100, reason: '' })
  }, [])

  // ── Modals ───────────────────────────────────────────────────────────────────
  const [modal, setModal] = useState({
    newFolder: false, renameFolder: false, renameImage: false, replaceImage: false, moveImage: false, moveFolder: false,
    folderName: '', imageName: '', targetFolderId: null, replaceFile: null, replaceProgress: 0,
    targetItem: null, error: '', loading: false,
    viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '', zipData: null, extension: '', mimeType: '', assetObj: null }
  })

  // ── Computed ─────────────────────────────────────────────────────────────────
  const usagePercent = Math.min(((authStore.user?.usedBytes || 0) / (authStore.user?.quotaBytes || 1)) * 100, 100)
  
  const [animatedUsagePercent, setAnimatedUsagePercent] = useState(0)
  
  useEffect(() => {
    let start = null;
    const duration = 1200;
    const target = usagePercent;
    
    if (!sidebarOpen) {
      setAnimatedUsagePercent(0);
      return;
    }
    
    if (target === 0) return setAnimatedUsagePercent(0);

    const step = (timestamp) => {
      if (!start) start = timestamp;
      const progress = timestamp - start;
      const percentage = Math.min(progress / duration, 1);
      const ease = 1 - Math.pow(1 - percentage, 4); // easeOutQuart
      setAnimatedUsagePercent(target * ease);
      
      if (progress < duration) {
        window.requestAnimationFrame(step);
      } else {
        setAnimatedUsagePercent(target);
      }
    };
    window.requestAnimationFrame(step);
  }, [usagePercent, sidebarOpen]);

  const usagePercentRounded = Math.round(animatedUsagePercent)
  const totalSizeMB = useMemo(() => formatSize(explorerStore.images.reduce((a, i) => a + i.size, 0)), [explorerStore.images])

  const roleDisplay = useMemo(() => {
    if (!currentWorkspace) return { label: 'Owner Mode', icon: 'shield' }
    if (myRole === 'Owner') return { label: 'Owner Mode', icon: 'shield' }
    if (myRole === 'Admin') return { label: 'Admin Mode', icon: 'shield' }
    if (myRole === 'Member') return { label: 'Member Mode', icon: 'person' }
    if (myRole === 'Viewer') return { label: 'Viewer Mode', icon: 'visibility' }
    return { label: 'Unknown Mode', icon: 'error' }
  }, [currentWorkspace, myRole])

  const setSortBy = (field) => {
    if (sortBy === field) setSortDir(p => p === 'asc' ? 'desc' : 'asc')
    else { setSortByState(field); setSortDir('asc') }
  }

  const sortItems = useCallback((arr, key) => [...arr].sort((a, b) => {
    let va, vb
    if (key === 'name') {
      va = a.name || a.originalName || ''
      vb = b.name || b.originalName || ''
      const comparison = compareNaturalValues(va, vb)
      return sortDir === 'asc' ? comparison : -comparison
    }
    else if (key === 'date') { va = new Date(a.createdAt); vb = new Date(b.createdAt) }
    else if (key === 'size') { va = a.size || 0; vb = b.size || 0 }
    else if (key === 'type') {
      va = a.mimeType || 'folder'
      vb = b.mimeType || 'folder'
      const comparison = compareNaturalValues(va, vb)
      return sortDir === 'asc' ? comparison : -comparison
    }
    if (va < vb) return sortDir === 'asc' ? -1 : 1
    if (va > vb) return sortDir === 'asc' ? 1 : -1
    return 0
  }), [sortDir])

  const filteredImages = useMemo(() => {
    let imgs = explorerStore.images
    if (filterType !== 'all') {
      imgs = imgs.filter(img => {
        const ext = img.originalName?.split('.').pop()?.toLowerCase();
        const isImage = img.type === 'image';
        const isVideo = img.type === 'video';
        const isAudio = img.mimeType?.includes('audio') || ['mp3', 'wav', 'ogg', 'm4a'].includes(ext);
        const isPdf = img.mimeType === 'application/pdf' || ext === 'pdf';
        const isCode = ['js', 'ts', 'jsx', 'tsx', 'py', 'json', 'xml', 'cpp', 'java', 'html', 'htm', 'css', 'sql'].includes(ext);
        const isDoc = (img.type === 'document' || ['doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx'].includes(ext)) && !isPdf && !isCode;

        if (filterType === 'folders') return false;
        if (filterType === 'image') return isImage;
        if (filterType === 'video') return isVideo;
        if (filterType === 'audio') return isAudio;
        if (filterType === 'pdf') return isPdf;
        if (filterType === 'docs') return isDoc;
        if (filterType === 'code') return isCode;
        if (filterType === 'binary') return !isImage && !isVideo && !isAudio && !isPdf && !isCode && !isDoc;
        
        return true
      })
    }
    return imgs
  }, [explorerStore.images, filterType])

  const filteredFolders = filterType === 'all' || filterType === 'folders' ? explorerStore.folders : [];

  const filteredFavourites = useMemo(() => {
    const favs = favourites || [];
    if (!favSearch) return favs;
    const lower = favSearch.toLowerCase();
    return favs.filter(f => (f.name||'').toLowerCase().includes(lower) || (f.originalName||'').toLowerCase().includes(lower));
  }, [favourites, favSearch]);

  const filteredTrashFolders = useMemo(() => {
    const folders = trashStore?.trashedFolders || [];
    if (!trashSearch) return folders;
    const lower = trashSearch.toLowerCase();
    return folders.filter(f => (f.name||'').toLowerCase().includes(lower));
  }, [trashStore?.trashedFolders, trashSearch]);

  const filteredTrashImages = useMemo(() => {
    const images = trashStore?.trashedImages || [];
    if (!trashSearch) return images;
    const lower = trashSearch.toLowerCase();
    return images.filter(i => (i.originalName||'').toLowerCase().includes(lower) || (i.name||'').toLowerCase().includes(lower));
  }, [trashStore?.trashedImages, trashSearch]);

  const trashItemLookup = useMemo(() => {
    const lookup = new Map()
    ;(trashStore?.trashedFolders || []).forEach(folder => {
      lookup.set(`folder:${folder._id}`, { id: folder._id, type: 'folder', label: folder.name })
    })
    ;(trashStore?.trashedImages || []).forEach(image => {
      lookup.set(`image:${image._id}`, { id: image._id, type: 'image', label: image.originalName })
    })
    return lookup
  }, [trashStore?.trashedFolders, trashStore?.trashedImages])

  const visibleTrashKeys = useMemo(() => ([
    ...filteredTrashFolders.map(folder => `folder:${folder._id}`),
    ...filteredTrashImages.map(image => `image:${image._id}`)
  ]), [filteredTrashFolders, filteredTrashImages])

  const selectedTrashItems = useMemo(() => (
    selectedTrashKeys
      .map(key => trashItemLookup.get(key))
      .filter(Boolean)
  ), [selectedTrashKeys, trashItemLookup])

  const allVisibleTrashSelected = visibleTrashKeys.length > 0 && visibleTrashKeys.every(key => selectedTrashKeys.includes(key))
  const someVisibleTrashSelected = visibleTrashKeys.some(key => selectedTrashKeys.includes(key))

  const filteredSharedWorkspaces = useMemo(() => {
    const wses = workspaceStore?.workspaces || [];
    if (!workspaceSearch) return wses;
    const lower = workspaceSearch.toLowerCase();
    return wses.filter(w => (w.name||'').toLowerCase().includes(lower));
  }, [workspaceStore?.workspaces, workspaceSearch]);


  const sortedFolders = useMemo(() => sortItems(filteredFolders, sortBy === 'size' ? 'name' : sortBy), [sortItems, filteredFolders, sortBy])
  const sortedImages = useMemo(() => sortItems(filteredImages, sortBy), [sortItems, filteredImages, sortBy])
  const hasAdvancedSearch = Boolean(
    searchQuery.trim() ||
    advancedFilters.type !== DEFAULT_ADVANCED_FILTERS.type ||
    advancedFilters.location !== DEFAULT_ADVANCED_FILTERS.location ||
    advancedFilters.dateModified !== DEFAULT_ADVANCED_FILTERS.dateModified ||
    advancedFilters.contentQuery?.trim()
  )
  const searchSummaryLabel = searchQuery.trim() || advancedFilters.contentQuery?.trim() || 'Advanced Search'
  const showAdvancedSearchTrigger = !currentWorkspace && !showSharedWorkspaces && !showTrash && !showFavourites && !showAnalytics && !showRecent && !showStorageRequests
  const isExplorerView = !showRecent && !showFavourites && !showTrash && !showSharedWorkspaces && !showAnalytics && !showStorageRequests
  const recentGroups = useMemo(() => categorizeRecentFiles(explorerStore.images), [explorerStore.images])
  const hasExplorerItems = sortedFolders.length > 0 || sortedImages.length > 0
  const showExplorerSkeleton = useSmoothLoading(isExplorerView && explorerStore.loading)
  const showRecentSkeleton = useSmoothLoading(showRecent && explorerStore.loading)
  const showTrashSkeleton = useSmoothLoading(showTrash && trashStore.loading)
  const showExplorerLoadingMask = isExplorerView && explorerStore.loading && hasExplorerItems && !showExplorerSkeleton

  const folderTotalPages = Math.ceil(sortedFolders.length / FOLDERS_PER_PAGE) || 1
  const fileTotalPages = Math.ceil(sortedImages.length / FILES_PER_PAGE) || 1
  const pagedFolders = useMemo(() => sortedFolders.slice((folderPage - 1) * FOLDERS_PER_PAGE, folderPage * FOLDERS_PER_PAGE), [sortedFolders, folderPage, FOLDERS_PER_PAGE])
  const pagedImages = useMemo(() => sortedImages.slice((filePage - 1) * FILES_PER_PAGE, filePage * FILES_PER_PAGE), [sortedImages, filePage, FILES_PER_PAGE])

  const thumbnailCols = { small: 'repeat(auto-fill,minmax(150px,1fr))', medium: 'repeat(auto-fill,minmax(220px,1fr))', large: 'repeat(auto-fill,minmax(280px,1fr))', 'very-large': 'repeat(auto-fill,minmax(340px,1fr))' }
  const thumbH = { small: 110, medium: 160, large: 200, 'very-large': 240 }

  // ── Routing ──────────────────────────────────────────────────────────────────
  const buildDashboardPath = (breadcrumb = []) => {
    const suffix = breadcrumb.map(c => encodeURIComponent(c.name)).join('/')
    return suffix ? `/dashboard/${suffix}` : '/dashboard'
  }
  const getDashboardPathSegments = () => {
    const rawPath = (pathname || '').replace(/^\/dashboard\/?/, '')
    if (!rawPath) return []
    return rawPath.split('/').filter(Boolean).map(p => decodeURIComponent(p))
  }
  const navigateToFolder = async (folderId, folderName) => {
    const nextBreadcrumb = await explorerStore.navigateTo(folderId, folderName)
    skipNextPathResolveRef.current = true
    router.push(buildDashboardPath(nextBreadcrumb))
    setFolderPage(1); setFilePage(1); setSearchQuery(''); setAdvancedFilters({ ...DEFAULT_ADVANCED_FILTERS });
  }

  
  function categorizeRecentFiles(files) {
    const groups = {
      'Today': [],
      'Yesterday': [],
      'Earlier This Week': [],
      'Earlier This Month': [],
      'Earlier This Year': [],
      'Older': []
    };
    
    const now = new Date();
    const todayStr = now.toDateString();
    
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0,0,0,0);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    files.forEach(f => {
      if (!f.lastAccessedAt) return; // Must have been accessed to appear in Recent!
      
      const d = new Date(f.lastAccessedAt);
      if (d.toDateString() === todayStr) groups['Today'].push(f);
      else if (d.toDateString() === yesterdayStr) groups['Yesterday'].push(f);
      else if (d >= startOfWeek) groups['Earlier This Week'].push(f);
      else if (d >= startOfMonth) groups['Earlier This Month'].push(f);
      else if (d >= startOfYear) groups['Earlier This Year'].push(f);
      else groups['Older'].push(f);
    });

    // Ensure they are sorted by lastAccessedAt descending
    Object.keys(groups).forEach(key => {
        groups[key].sort((a, b) => new Date(b.lastAccessedAt) - new Date(a.lastAccessedAt));
    });

    return Object.entries(groups).filter(([_, arr]) => arr.length > 0);
  }

  const closeModals = () => setModal({
    newFolder: false, renameFolder: false, renameImage: false, replaceImage: false, moveImage: false, moveFolder: false,
    folderName: '', imageName: '', targetFolderId: null, replaceFile: null, replaceProgress: 0,
    targetItem: null, error: '', loading: false,
    viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '', zipData: null, extension: '', mimeType: '', assetObj: null }
  })

  const handleSelectPersonal = async () => {
    workspaceStore.setCurrentWorkspace(null)
    setShowSharedWorkspaces(false)
    setShowFavourites(false); setShowRecent(false);
    setShowTrash(false)
    setShowAnalytics(false)
    setShowStorageRequests(false)
    await navigateToFolder(null, null)
  }

  // ── Favourites ───────────────────────────────────────────────────────────────
  const toggleFavourite = (item) => {
    const userId = authStore.user?.userId || authStore.user?._id
    const exists = favourites.find(f => f._id === item._id)
    const next = exists
      ? favourites.filter(f => f._id !== item._id)
      : [...favourites, { _id: item._id, name: item.name || item.originalName, type: item.mimeType ? 'file' : 'folder', mimeType: item.mimeType, cdnUrl: item.cdnUrl, originalName: item.originalName }]
    setFavourites(next)
    if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next))
    toast.success(exists ? 'Removed from favourites' : 'Added to favourites')
  }
  const isFavourited = (id) => favourites.some(f => f._id === id)

  const handleNavigateHome = async () => {
    setShowSharedWorkspaces(false)
    setShowFavourites(false)
    setShowTrash(false)
    setShowAnalytics(false)
    setShowRecent(false)
    setShowStorageRequests(false)
    workspaceStore.setCurrentWorkspace(null)
    await navigateToFolder(null, null)
  }

  const toggleTrashSelection = (itemType, itemId) => {
    const key = `${itemType}:${itemId}`
    setSelectedTrashKeys(prev => prev.includes(key) ? prev.filter(value => value !== key) : [...prev, key])
  }

  const toggleAllVisibleTrashSelection = () => {
    setSelectedTrashKeys(prev => {
      if (allVisibleTrashSelected) {
        return prev.filter(key => !visibleTrashKeys.includes(key))
      }

      return [...new Set([...prev, ...visibleTrashKeys])]
    })
  }

  const clearTrashSelection = () => setSelectedTrashKeys([])

  const handleBulkRestoreTrash = async () => {
    if (!selectedTrashItems.length) return

    setTrashBulkProcessing(true)
    try {
      await trashStore.bulkRestoreItems(selectedTrashItems)
      toast.success(`${selectedTrashItems.length} item${selectedTrashItems.length === 1 ? '' : 's'} restored`)
      clearTrashSelection()
    } catch {
      toast.error('Failed to restore selected items')
    } finally {
      setTrashBulkProcessing(false)
    }
  }

  const handleBulkDeleteTrash = async () => {
    if (!selectedTrashItems.length) return

    const top10Ids = analyticsData.filter(img => img.views > 0).slice(0, 10).map(img => img._id)
    const containsTopAsset = selectedTrashItems.some(item => item.type === 'image' && top10Ids.includes(item.id))
    const confirmed = await ask({
      title: `Delete ${selectedTrashItems.length} item${selectedTrashItems.length === 1 ? '' : 's'} permanently?`,
      message: containsTopAsset
        ? 'Your selection includes a Top 10 most used asset. This action cannot be undone.'
        : 'These selected items will be permanently deleted and cannot be restored.',
      confirmText: 'Delete Selected',
      isDanger: true,
      ...(containsTopAsset && { typeToConfirmString: 'DELETE' })
    })

    if (!confirmed) return

    setTrashBulkProcessing(true)
    try {
      await trashStore.bulkPermanentDelete(selectedTrashItems)
      toast.success(`${selectedTrashItems.length} item${selectedTrashItems.length === 1 ? '' : 's'} deleted`)
      clearTrashSelection()
    } catch {
      toast.error('Failed to delete selected items')
    } finally {
      setTrashBulkProcessing(false)
    }
  }

  // ── Move Folder ───────────────────────────────────────────────────────────────
  const openMoveFolderModal = (f) => setModal(p => ({ ...p, moveFolder: true, targetItem: f, targetFolderId: null, error: '' }))
  const submitMoveFolder = async () => {
    setModal(p => ({ ...p, loading: true, error: '' }))
    try {
      await api.patch(`/folders/${modal.targetItem._id}/move`, { parentId: modal.targetFolderId })
      toast.success('Folder moved'); closeModals()
    } catch (err) { setModal(p => ({ ...p, error: err.response?.data?.message || 'Failed to move', loading: false })) }
  }

  // ── Upload ───────────────────────────────────────────────────────────────────
  const triggerUpload = () => { setActiveDropdown(null); fileInputRef.current?.click() }
  const triggerFolderUpload = () => { setActiveDropdown(null); folderInputRef.current?.click() }
  const processFiles = async (files) => {
    if (!files.length) return
    setUploading(true)
    for (let i = 0; i < files.length; i++) {
      setUploadLabel(`${i + 1}/${files.length}`); setUploadPercent(0)
      try { await explorerStore.uploadImage(files[i], p => setUploadPercent(p)); toast.success(`Uploaded: ${files[i].name}`) }
      catch (err) { toast.error(err.response?.data?.message || `Failed: ${files[i].name}`) }
    }
    setUploading(false)
    // Fallback refresh — ensures files always appear even if socket event missed
    explorerStore.fetchContents()
  }
  const processFolderUpload = async (files) => {
    if (!files.length) return
    // Get root folder name from the first file's webkitRelativePath
    const rootFolderName = files[0].webkitRelativePath?.split('/')[0] || 'Uploaded Folder'
    setUploading(true)
    setUploadLabel(`Creating folder "${rootFolderName}"...`)
    let folderId = null
    try {
      const folderResult = await explorerStore.createFolder(rootFolderName, explorerStore.currentFolderId)
      folderId = folderResult?._id || null
      toast.success(`Folder "${rootFolderName}" created`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create folder')
      setUploading(false); return
    }
    // Navigate into new folder and upload all files there
    if (folderId) await explorerStore.navigateTo(folderId, rootFolderName)
    for (let i = 0; i < files.length; i++) {
      setUploadLabel(`${i + 1}/${files.length}`); setUploadPercent(0)
      try { await explorerStore.uploadImage(files[i], p => setUploadPercent(p)) }
      catch (err) { toast.error(err.response?.data?.message || `Failed: ${files[i].name}`) }
    }
    toast.success(`Folder upload complete!`)
    setUploading(false)
  }
  const handleUpload = async (e) => {
    const files = Array.from(e.target.files)
    if (files.length && files[0].webkitRelativePath) { await processFolderUpload(files) }
    else { await processFiles(files) }
    e.target.value = ''
  }
  const handleDrop = async (e) => { e.preventDefault(); setIsDragging(false); if (!isViewer) await processFiles(Array.from(e.dataTransfer.files)) }

  // ── Folder CRUD ───────────────────────────────────────────────────────────────
  const openNewFolder = () => { setActiveDropdown(null); setModal(p => ({ ...p, newFolder: true, folderName: '', error: '' })) }
  const submitNewFolder = async () => {
    if (!modal.folderName.trim()) return
    setModal(p => ({ ...p, loading: true, error: '' }))
    try { await explorerStore.createFolder(modal.folderName, explorerStore.currentFolderId); toast.success('Folder created'); closeModals() }
    catch (err) { setModal(p => ({ ...p, error: err.response?.data?.message || 'Failed', loading: false })) }
  }
  const openRenameFolder = (f) => setModal(p => ({ ...p, renameFolder: true, folderName: f.name, targetItem: f, error: '' }))
  const submitRenameFolder = async () => {
    if (!modal.folderName.trim()) return
    setModal(p => ({ ...p, loading: true, error: '' }))
    try { await explorerStore.renameFolder(modal.targetItem._id, modal.folderName); toast.success('Folder renamed'); closeModals() }
    catch (err) { setModal(p => ({ ...p, error: err.response?.data?.message || 'Failed', loading: false })) }
  }
  const confirmDeleteFolder = async (folder) => {
    const ok = await ask({ title: 'Delete Folder?', message: `Delete "${folder.name}"? All files will be moved to trash.`, confirmText: 'Delete', isDanger: true })
    if (ok) { 
      try { 
        await explorerStore.deleteFolder(folder._id); 
        setFavourites(p => { const next = p.filter(f => f._id !== folder._id); const userId = authStore.user?.userId || authStore.user?._id; if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next)); return next });
        toast.success('Deleted') 
      } catch { toast.error('Delete failed') } 
    }
  }

  // ── File CRUD ─────────────────────────────────────────────────────────────────
  const openRenameImage = (img) => {
    const lastDot = img.originalName.lastIndexOf('.')
    let base = img.originalName
    let ext = ''
    if (lastDot > 0) {
      base = img.originalName.substring(0, lastDot)
      ext = img.originalName.substring(lastDot)
    }
    setModal(p => ({ ...p, renameImage: true, imageName: base, imageExt: ext, targetItem: img, error: '' }))
  }
  const submitRenameImage = async () => {
    if (!modal.imageName.trim()) return
    setModal(p => ({ ...p, loading: true, error: '' }))
    try { await explorerStore.renameImage(modal.targetItem._id, modal.imageName + (modal.imageExt || '')); toast.success('Updated'); closeModals() }
    catch (err) { setModal(p => ({ ...p, error: err.response?.data?.message || 'Failed', loading: false })) }
  }
  const openReplaceImage = (img) => {
    setModal({
      newFolder: false, renameFolder: false, renameImage: false, replaceImage: true, moveImage: false, moveFolder: false,
      folderName: '', imageName: img.originalName || '', targetFolderId: null, replaceFile: null, replaceProgress: 0,
      targetItem: img, error: '', loading: false,
      viewer: { isOpen: false, type: '', url: '', title: '', content: '', downloadUrl: '', zipData: null, extension: '', mimeType: '', assetObj: null }
    })
  }
  const submitReplaceImage = async () => {
    if (!modal.targetItem || !modal.replaceFile) {
      setModal(p => ({ ...p, error: 'Please select a replacement file' }))
      return
    }
    setModal(p => ({ ...p, loading: true, error: '', replaceProgress: 0 }))
    try {
      const updated = await explorerStore.replaceImage(
        modal.targetItem._id,
        modal.replaceFile,
        modal.imageName,
        (pct) => setModal(p => ({ ...p, replaceProgress: pct }))
      )
      setAnalyticsData(prev => prev.map(img => img._id === updated._id ? updated : img))
      setFavourites(prev => {
        const next = prev.map(f => f._id === updated._id ? { ...f, name: updated.originalName, originalName: updated.originalName, mimeType: updated.mimeType } : f)
        const userId = authStore.user?.userId || authStore.user?._id
        if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next))
        return next
      })
      toast.success('Asset replaced — CDN URL remained constant!')
      closeModals()
    } catch (err) {
      setModal(p => ({ ...p, error: err.response?.data?.message || err.message || 'Failed to replace asset', loading: false }))
    }
  }
  const openMoveImage = (img) => setModal(p => ({ ...p, moveImage: true, targetItem: img, targetFolderId: img.folderId || null, error: '' }))
  const submitMoveImage = async () => {
    setModal(p => ({ ...p, loading: true, error: '' }))
    try { await explorerStore.moveImage(modal.targetItem._id, modal.targetFolderId); toast.success('Moved'); closeModals() }
    catch (err) { setModal(p => ({ ...p, error: err.response?.data?.message || 'Failed', loading: false })) }
  }
  const confirmDeleteImage = async (image) => {
    const isTop10 = analyticsData.filter(img => img.views > 0).slice(0, 10).some(img => img._id === image._id);
    const message = isTop10 ? `WARNING: This is one of your most used assets! Are you sure you want to move "${image.originalName}" to trash?` : `Move "${image.originalName}" to trash?`;
    const ok = await ask({ title: 'Delete Asset?', message, confirmText: 'Delete', isDanger: true })
    if (ok) { 
      try { 
        await explorerStore.deleteImage(image._id); 
        setFavourites(p => { const next = p.filter(f => f._id !== image._id); const userId = authStore.user?.userId || authStore.user?._id; if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next)); return next });
        toast.success('Deleted') 
      } catch { toast.error('Delete failed') } 
    }
  }

  const copyUrl = (asset) => {
    const isConvertible = ['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip','application/x-zip-compressed'].includes(asset?.mimeType)
    
    let link = normalizeAssetUrl(asset?.cdnUrl)
    if (isConvertible) link = `${window.location.origin}/view/${asset._id}`
    
    navigator.clipboard.writeText(link).then(() => { setCopiedId(asset._id); toast.success('URL Copied!'); setTimeout(() => setCopiedId(null), 2500) })
  }
  const getDownloadUrl = (asset) => normalizeAssetUrl(asset?.cdnUrl)?.replace('/cdn/', '/api/download/') || asset?.cdnUrl

  const fetchStorageRequests = async () => {
    try {
      const endpoint = authStore.user?.role === 'admin' ? '/admin/storage-requests' : '/auth/storage-requests';
      const res = await api.get(endpoint);
      setStorageRequestsData(res.data);
    } catch (err) {
      toast.error('Failed to fetch storage requests');
    }
  }

  useEffect(() => {
    if (showStorageRequests) {
      fetchStorageRequests();
    }
  }, [showStorageRequests, authStore.user?.role]);

  const handleRequestStorage = async () => {
    if (!storageModal.amountMB || isNaN(storageModal.amountMB) || storageModal.amountMB <= 0 || !Number.isInteger(Number(storageModal.amountMB))) {
      return toast.error('Please enter a valid positive integer amount in MB')
    }
    setIsRequestingStorage(true)
    try {
      const res = await api.post('/auth/request-storage', { amountMB: Number(storageModal.amountMB), reason: storageModal.reason })
      toast.success(res.data.message)
      setStorageModal({ isOpen: false, amountMB: 100, reason: '' })
      // Automatically refresh the table if they are on the Storage Requests view
      if (showStorageRequests) {
        fetchStorageRequests();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Storage request failed')
    } finally {
      setIsRequestingStorage(false)
    }
  }

  const handleAdminStorageAction = async (id, action) => {
    setAdminStorageProcessing(true)
    try {
      const payload = action === 'approve' ? { approvedMB: Number(adminStorageQuota), reason: adminStorageReason } : { reason: adminStorageReason }
      const res = await api.post(`/admin/storage-requests/${id}/${action}`, payload)
      toast.success(res.data.message)
      setAdminStorageAction({ reqId: null, action: null })
      setAdminStorageReason('')
      if (showStorageRequests) {
        fetchStorageRequests()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed')
    } finally {
      setAdminStorageProcessing(false)
    }
  }

  const openAsset = async (asset) => {
    // Track access silently
    api.post(`/images/${asset._id}/access`).catch(()=>null);
    const versionParams = asset.updatedAt ? { v: String(new Date(asset.updatedAt).getTime()) } : {}
    const cdnPreviewUrl = (url, extra = {}) => {
      const merged = { ...versionParams, ...extra }
      return Object.keys(merged).length ? appendUrlParams(normalizeAssetUrl(url), merged) : normalizeAssetUrl(url)
    }

    const ext = asset.originalName?.split('.').pop()?.toLowerCase() || ''
    const codeExts = new Set(['py','js','ts','jsx','tsx','java','c','cpp','cs','go','rb','php','swift','kt','rs','r','m','h','hpp','lua','pl','scala','sql','sh','bash','zsh','fish','ps1','bat','cmd','yml','yaml','toml','ini','cfg','env','dockerfile','makefile','gradle','cmake','tf','hcl','dart','vue','svelte','html','css','scss','sass','less','xml','json','md','mdx','graphql','proto','asm','s','vb','f90','jl'])
    const binaryExts = new Set(['exe','msi','dmg','apk','deb','rpm','bin','iso','dll','img','appimage','elf','so','dylib','pkg','cab','jar','war','ear'])
    const textTypes = ['text/plain', 'application/json', 'application/xml']
    const isConvertible = ['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip','application/x-zip-compressed'].includes(asset.mimeType)

    // Binary / executable — download only, no preview
    if (asset.type === 'binary' || binaryExts.has(ext)) {
      return setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'binary', title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext } }))
    }
    // Code file — load as text with syntax highlight hint
    if (asset.type === 'code' || codeExts.has(ext)) {
      setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'code', title: asset.originalName, content: 'Loading...', downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext }, loading: true }))
      try {
        const res = await fetch(cdnPreviewUrl(asset.cdnUrl, { raw: 'true' }))
        const text = await res.text()
        setModal(p => ({ ...p, viewer: { ...p.viewer, content: text }, loading: false }))
      } catch {
        setModal(p => ({ ...p, viewer: { ...p.viewer, content: 'Could not load file.' }, loading: false }))
      }
      return
    }
    if (asset.type === 'image') return setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'image', url: cdnPreviewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext } }))
    if (asset.type === 'video') return setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'video', url: cdnPreviewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext } }))
    if (asset.type === 'audio') return setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'audio', url: cdnPreviewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext } }))
    if (asset.mimeType === 'application/pdf') return setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'pdf', url: cdnPreviewUrl(asset.cdnUrl, { raw: 'true' }), title: asset.originalName, downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext } }))
    if (asset.type === 'document' && textTypes.includes(asset.mimeType)) {
      setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'text', title: asset.originalName, content: 'Loading...', downloadUrl: getDownloadUrl(asset), mimeType: asset.mimeType, extension: ext }, loading: true }))
      try { const res = await fetch(cdnPreviewUrl(asset.cdnUrl)); const text = await res.text(); setModal(p => ({ ...p, viewer: { ...p.viewer, content: text }, loading: false })) }
      catch { setModal(p => ({ ...p, viewer: { ...p.viewer, content: 'Error loading.' }, loading: false })) }
      return
    }
    if (isConvertible) {
      const isZip = ['application/zip','application/x-zip-compressed'].includes(asset.mimeType)
      setModal(p => ({ ...p, viewer: { assetId: asset._id, assetObj: asset, isOpen: true, type: 'converting', title: asset.originalName, downloadUrl: getDownloadUrl(asset), content: isZip ? 'Reading archive...' : 'Converting...', zipData: null, mimeType: asset.mimeType, extension: ext } }))
      try {
        const token = localStorage.getItem('cdn_token')
        const convertQuery = asset.updatedAt ? `?v=${new Date(asset.updatedAt).getTime()}` : ''
        const response = await fetch(`/api/convert/${asset._id}${convertQuery}`, { headers: { 'Authorization': `Bearer ${token}` } })
        if (!response.ok) throw new Error('Server error')
        const contentType = response.headers.get('content-type') || ''
        if (isZip) { 
            const zipData = await response.json(); 
            setModal(p => (p.viewer.isOpen && p.viewer.assetId === asset._id) ? { ...p, viewer: { ...p.viewer, type: 'zip', zipData } } : p)
        }
        else if (contentType.includes('application/pdf')) { 
            const blob = await response.blob(); 
            const blobUrl = URL.createObjectURL(blob); 
            setModal(p => (p.viewer.isOpen && p.viewer.assetId === asset._id) ? { ...p, viewer: { ...p.viewer, type: 'pdf', url: blobUrl } } : p)
        }
        else if (contentType.includes('text/html')) { 
            let htmlContent = await response.text(); 
            htmlContent = htmlContent.replace('</head>', '<style>.modal-head{display:none!important} .modal{max-width:none!important;border-radius:0!important;border:none!important;box-shadow:none!important;height:100vh!important;margin:0!important} body{padding:0!important;margin:0!important;background:transparent!important}</style></head>'); 
            setModal(p => (p.viewer.isOpen && p.viewer.assetId === asset._id) ? { ...p, viewer: { ...p.viewer, type: 'html-doc', content: htmlContent } } : p)
        }
        else throw new Error('Unexpected response')
      } catch { 
          setModal(p => (p.viewer.isOpen && p.viewer.assetId === asset._id) ? { ...p, viewer: { ...p.viewer, type: 'error', content: 'Conversion failed' } } : p) 
      }
      return
    }
    window.open(normalizeAssetUrl(asset.cdnUrl), '_blank')
  }

  const openInNewTab = (asset) => {
    const ext = asset.originalName?.split('.').pop()?.toLowerCase() || ''
    const isNativeMedia = ['png','jpg','jpeg','gif','webp','svg','avif','ico','mp4','webm','mp3','wav','ogg','pdf'].includes(ext)
    
    if (isNativeMedia) {
      window.open(normalizeAssetUrl(asset.cdnUrl), '_blank')
    } else {
      window.open(`/view/${asset._id}`, '_blank')
    }
  }

  const handleLogout = () => { authStore.logout() }

  // ── API Tokens ────────────────────────────────────────────────────────────────
  const currentCurlPath = useMemo(() => explorerStore.breadcrumb.map(c => encodeURIComponent(c.name)).join('/') || 'path/to/folder', [explorerStore.breadcrumb])
  const curlExamples = useMemo(() => {
    const base = API_BASE_URL.replace(/\/api$/, ''); const token = newApiToken || 'YOUR_API_TOKEN'
    const wf = currentWorkspace?._id ? ` \\\n  -F "workspaceId=${currentWorkspace._id}"` : ''
    const wq = currentWorkspace?._id ? `?workspaceId=${currentWorkspace._id}` : ''
    const ef = encodeURIComponent(apiCommandFileName.trim() || 'file.png')
    const fp = `${currentCurlPath}/${ef}`
    return {
      upload: `curl -X POST "${base}/api/upload-by-path/${currentCurlPath}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -F "asset=@/path/to/${ef}"${wf}`,
      list: `curl "${base}/api/by-path/folders/${currentCurlPath}${wq}" \\\n  -H "Authorization: Bearer ${token}"`,
      view: `curl "${base}/api/by-path/assets/${fp}${wq}" \\\n  -H "Authorization: Bearer ${token}"`,
      rename: `curl -X PATCH "${base}/api/by-path/assets/${fp}${wq}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"originalName":"new-name.png"}'`,
      replace: `curl -X PUT "${base}/api/by-path/assets/${fp}${wq}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -F "asset=@/path/to/${ef}"`,
      delete: `curl -X DELETE "${base}/api/by-path/assets/${fp}${wq}" \\\n  -H "Authorization: Bearer ${token}"`,
    }
  }, [apiCommandFileName, currentCurlPath, currentWorkspace?._id, newApiToken])

  const fetchApiTokens = async () => { setApiTokenLoading(true); setApiTokenError(''); try { const { data } = await api.get('/auth/api-tokens'); setApiTokens(data.tokens || []) } catch { setApiTokenError('Failed to load') } finally { setApiTokenLoading(false) } }
  const openApiTokens = async () => { setShowApiTokens(true); setNewApiToken(''); await fetchApiTokens() }
  const generateApiToken = async () => { setApiTokenLoading(true); setApiTokenError(''); try { const { data } = await api.post('/auth/api-tokens', { name: apiTokenName }); setNewApiToken(data.token); setApiTokens(p => [data.apiToken, ...p]); toast.success('Token generated') } catch (err) { toast.error(err.response?.data?.message || 'Failed'); setApiTokenError(err.response?.data?.message || 'Failed') } finally { setApiTokenLoading(false) } }
  const revokeApiToken = async (id) => { try { await api.delete(`/auth/api-tokens/${id}`); setApiTokens(p => p.filter(t => t._id !== id)); toast.success('Revoked') } catch { toast.error('Failed to revoke') } }
  const copyText = (text, msg = 'Copied') => navigator.clipboard.writeText(text).then(() => toast.success(msg))

  // ── Effects ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    const userId = authStore.user?.userId || authStore.user?._id
    if (!userId) return
    const stored = localStorage.getItem(`tcdn_favourites_${userId}`)
    if (stored) { try { setFavourites(JSON.parse(stored)) } catch {} }
    const storedHistory = localStorage.getItem('tcdn_search_history')
    if (storedHistory) { try { setSearchHistory(JSON.parse(storedHistory)) } catch {} }
  }, [authStore.user?.userId, authStore.user?._id])

  useEffect(() => {
    workspaceStore.fetchWorkspaces()
    notificationStore.fetchNotifications()
    authStore.fetchMe().catch(() => {})
  }, [])

  // ── Handle ?workspace= query param (from notification "Open Workspace" link) ──
  // Runs whenever workspaces list loads or the query param changes.
  // Finds the matching workspace and switches to it, then cleans the URL.
  useEffect(() => {
    const workspaceId = searchParams.get('workspace')
    if (!workspaceId || !workspaceStore.workspaces.length) return
    const target = workspaceStore.workspaces.find(ws => ws._id === workspaceId)
    if (target) {
      workspaceStore.setCurrentWorkspace(target)
      setShowSharedWorkspaces(false)
      setShowFavourites(false)
      setShowTrash(false)
      setShowAnalytics(false)
      setShowRecent(false)
      setShowStorageRequests(false)
      explorerStore.navigateTo(null, null).catch(() => {})
      // Clean the URL so the param doesn't persist
      router.replace('/dashboard')
    }
  }, [searchParams, workspaceStore.workspaces]) // eslint-disable-line react-hooks/exhaustive-deps



  useEffect(() => {
    explorerStore.fetchAllFolders()
  }, [workspaceStore.currentWorkspace?._id])

  // Refresh user storage info every 30s
  useEffect(() => {
    const interval = setInterval(() => { authStore.fetchMe().catch(() => {}) }, 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (skipNextPathResolveRef.current) {
      skipNextPathResolveRef.current = false
      return
    }
    const pathSegments = getDashboardPathSegments()
    explorerStore.resolvePath(pathSegments).catch(() => router.replace('/dashboard'))
  }, [pathname, currentWorkspace?._id])

  useEffect(() => {
    if (!isExplorerView) return

    if (!hasAdvancedSearch && !prevHasAdvancedSearchRef.current) {
      return
    }

    const timer = setTimeout(() => {
      const fetchPayload = {
        query: searchQuery,
        ...advancedFilters
      };
      
      if (advancedFilters.location === 'Favourites') {
         fetchPayload.favouriteIds = favourites.map(f => f._id).join(',');
      }

      explorerStore.fetchContents(fetchPayload);
      prevHasAdvancedSearchRef.current = hasAdvancedSearch;

      // Save to history if valid search
      if (searchQuery.trim()) {
         setSearchHistory(prev => {
            const next = [searchQuery.trim(), ...prev.filter(h => h !== searchQuery.trim())].slice(0, 5);
            localStorage.setItem('tcdn_search_history', JSON.stringify(next));
            return next;
         });
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery, advancedFilters, favourites, isExplorerView, hasAdvancedSearch])

  // Load analytics data eagerly so stats are always available (top-10 checks, badges, etc.)
  useEffect(() => {
    api.get('/images/all', {
      params: currentWorkspace ? { workspaceId: currentWorkspace._id } : {}
    })
      .then(res => setAnalyticsData(res.data.images || []))
      .catch(err => console.error('Failed to load analytics', err))
  }, [currentWorkspace?._id])

  // Debounced DuckDB search
  useEffect(() => {
    if (!dbReady) return
    if (!analyticsSearch.trim()) { setAnalyticsSearchResults(null); return }
    const timer = setTimeout(async () => {
      const results = await dbSearchFiles(analyticsSearch)
      setAnalyticsSearchResults(results)
    }, 250)
    return () => clearTimeout(timer)
  }, [analyticsSearch, dbReady, dbSearchFiles])

  useEffect(() => {
    const token = localStorage.getItem('cdn_token')
    if (!token) return
    const socket = initiateSocketConnection(token)
    const handleNotification = (n) => { console.log('RECEIVED NOTIFICATION:', n); useNotificationStore.getState().addNotification(n); toast.success('New notification received!'); }
    const handleStorageUpdate = (data) => { useAuthStore.getState().fetchMe() }
    const handleStorageReqUpdate = (req) => { setStorageRequestsData(prev => { const idx = prev.findIndex(r => r._id === req._id); if (idx !== -1) { const copy = [...prev]; copy[idx] = req; return copy; } return [req, ...prev]; }); }
    socket.on('NOTIFICATION_ADDED', handleNotification)
    socket.on('STORAGE_UPDATED', handleStorageUpdate)
    socket.on('STORAGE_REQUEST_UPDATED', handleStorageReqUpdate)
    const scAC = (a) => { explorerStore.handleSocketEvent('ASSET_CREATED', a); setAnalyticsData(prev => [...prev, a]); }
    const scAU = (a) => {
      explorerStore.handleSocketEvent('ASSET_UPDATED', a);
      setAnalyticsData(prev => prev.map(img => img._id === a._id ? a : img));
      setFavourites(prev => {
        if (!prev.some(f => f._id === a._id)) return prev;
        const next = prev.map(f => f._id === a._id ? { ...f, name: a.originalName, originalName: a.originalName, mimeType: a.mimeType } : f);
        const userId = authStore.user?.userId || authStore.user?._id;
        if (userId) localStorage.setItem(`tcdn_favourites_${userId}`, JSON.stringify(next));
        return next;
      });
    }
    const scAD = (id) => { explorerStore.handleSocketEvent('ASSET_DELETED', id); setAnalyticsData(prev => prev.filter(img => img._id !== id)); }
    const scAV = (data) => setAnalyticsData(prev => prev.map(img => img._id === data._id ? { ...img, views: data.views } : img));
    const scFC = (f) => explorerStore.handleSocketEvent('FOLDER_CREATED', f)
    const scFU = (f) => explorerStore.handleSocketEvent('FOLDER_UPDATED', f)
    const scFD = (id) => explorerStore.handleSocketEvent('FOLDER_DELETED', id)
    const scWA = (ws) => { workspaceStore.handleSocketEvent('WORKSPACE_ADDED', ws); toast.success(`Added to: ${ws.name}`) }
    const scWU = (ws) => workspaceStore.handleSocketEvent('WORKSPACE_UPDATED', ws)
    const scWR = (id) => { const ws = workspaceStore.workspaces.find(w => w._id === id); workspaceStore.handleSocketEvent('WORKSPACE_REMOVED', id); if (ws) toast.error(`Removed from: ${ws.name}`); if (workspaceStore.currentWorkspace?._id === id) handleSelectPersonal() }
    const scWD = (id) => { workspaceStore.handleSocketEvent('WORKSPACE_DELETED', id); toast.error('A workspace was deleted'); if (workspaceStore.currentWorkspace?._id === id) handleSelectPersonal() }
    socket.on('ASSET_CREATED', scAC); socket.on('ASSET_UPDATED', scAU); socket.on('ASSET_DELETED', scAD); socket.on('ASSET_VIEWED', scAV)
    socket.on('FOLDER_CREATED', scFC); socket.on('FOLDER_UPDATED', scFU); socket.on('FOLDER_DELETED', scFD)
    socket.on('WORKSPACE_ADDED', scWA); socket.on('WORKSPACE_UPDATED', scWU); socket.on('WORKSPACE_REMOVED', scWR); socket.on('WORKSPACE_DELETED', scWD)
    return () => { socket.off('ASSET_CREATED', scAC); socket.off('ASSET_UPDATED', scAU); socket.off('ASSET_DELETED', scAD); socket.off('ASSET_VIEWED', scAV)
      socket.off('NOTIFICATION_ADDED', handleNotification); socket.off('STORAGE_UPDATED', handleStorageUpdate); socket.off('STORAGE_REQUEST_UPDATED', handleStorageReqUpdate); socket.off('FOLDER_CREATED', scFC); socket.off('FOLDER_UPDATED', scFU); socket.off('FOLDER_DELETED', scFD); socket.off('WORKSPACE_ADDED', scWA); socket.off('WORKSPACE_UPDATED', scWU); socket.off('WORKSPACE_REMOVED', scWR); socket.off('WORKSPACE_DELETED', scWD); disconnectSocket() }
  }, [])

  useEffect(() => {
    const id = currentWorkspace?._id
    if (id) { joinRoom(id); return () => leaveRoom(id) }
  }, [currentWorkspace?._id])

  useEffect(() => {
    setSelectedTrashKeys(prev => prev.filter(key => trashItemLookup.has(key)))
  }, [trashItemLookup])

  useEffect(() => {
    if (!showTrash) {
      setSelectedTrashKeys([])
    }
  }, [showTrash])

  const isEmpty = explorerStore.folders.length === 0 && explorerStore.images.length === 0 && !explorerStore.loading

  // ── Profile ref for outside click ────────────────────────────────────────────
  const profileRef = useRef(null)
  useEffect(() => {
    if (!showProfileDD) return
    const handler = (e) => { if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfileDD(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showProfileDD])

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────

  // Block render while session is being restored from localStorage.
  // This prevents a premature redirect to /login on page refresh.
  if (authStore.isInitializing) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: '#f0f5ff'
      }}>
        <div style={{
          width: 36, height: 36, border: '3px solid #e2e8f0',
          borderTopColor: '#2563eb', borderRadius: '50%',
          animation: 'spin 0.75s linear infinite'
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <>
      <div
        className={`tcdn-app ${sidebarOpen ? '' : 'sidebar-collapsed'}`}
        onDragOver={e => { e.preventDefault(); if (!isViewer) setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        {/* ── TOPBAR ─────────────────────────────────────────────────────── */}
        <header className="tcdn-topbar" style={{ position: 'relative' }}>
          <div className="tcdn-topbar-left" style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
            <div className="tcdn-logo-wrap" style={{ padding: 0, gap: '8px', marginLeft: '24px', marginRight: '32px', display: 'flex', alignItems: 'center' }}>
              <div className="tcdn-logo-icon" onClick={() => setSidebarOpen(p => !p)} style={{ width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
              </div>
              <span className="tcdn-logo-text" onClick={handleNavigateHome} style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.3px', lineHeight: 1, cursor: 'pointer' }}>TarcinCDN</span>
            </div>
          </div>

          {/* Search */}
          {!showStorageRequests && (
          <div className={`tcdn-search-pill ${isSearchFocused ? 'focused' : ''}`}>
            <SearchIcon sx={{ fontSize: 18, color: '#475569' }} />
            <input
              suppressHydrationWarning
              placeholder={showSharedWorkspaces ? "Search workspaces..." : showTrash ? "Search trash..." : showFavourites ? "Search favourites..." : showAnalytics ? "Search files..." : showRecent ? "Search recent files..." : "Search files & folders..."}
              value={showSharedWorkspaces ? workspaceSearch : showTrash ? trashSearch : showFavourites ? favSearch : showAnalytics ? analyticsSearch : showRecent ? recentSearch : searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  const val = showSharedWorkspaces ? workspaceSearch : showTrash ? trashSearch : showFavourites ? favSearch : showAnalytics ? analyticsSearch : showRecent ? recentSearch : searchQuery;
                  saveSearchToHistory(val);
                }
              }}
              onChange={e => { 
                  if (showSharedWorkspaces) setWorkspaceSearch(e.target.value);
                  else if (showTrash) setTrashSearch(e.target.value);
                  else if (showFavourites) setFavSearch(e.target.value);
                  else if (showAnalytics) setAnalyticsSearch(e.target.value);
                  else if (showRecent) setRecentSearch(e.target.value);
                  else { setSearchQuery(e.target.value); setFilePage(1); setFolderPage(1); }
              }}
              style={{ fontSize: '14px', flex: 1, border: 'none', outline: 'none', background: 'transparent', padding: '0 8px' }}
            />
            {(showSharedWorkspaces ? workspaceSearch : showTrash ? trashSearch : showFavourites ? favSearch : showAnalytics ? analyticsSearch : showRecent ? recentSearch : searchQuery) && (
              <button onClick={() => { 
                  if (showSharedWorkspaces) setWorkspaceSearch('');
	                  else if (showTrash) setTrashSearch('');
	                  else if (showFavourites) setFavSearch('');
	                  else if (showAnalytics) setAnalyticsSearch('');
	                  else if (showRecent) setRecentSearch('');
	                  else { setSearchQuery(''); setFilePage(1); setFolderPage(1); setAdvancedFilters({ ...DEFAULT_ADVANCED_FILTERS }); }
	              }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', display: 'flex', padding: 0, marginRight: '8px' }}>
	                <CloseIcon sx={{ fontSize: 16 }} />
	              </button>
	            )}
	
            {isSearchFocused && searchHistory.length > 0 && (
              <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, background: '#fff', borderRadius: '12px', boxShadow: '0 8px 32px rgba(15,23,42,0.12)', border: '1px solid #e2e8f0', zIndex: 1000, overflow: 'hidden' }}>
                <div style={{ padding: '8px 12px', fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', background: '#f8faff', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <span>Recent Searches</span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      clearSearchHistory();
                    }}
                    style={{ border: 'none', background: 'transparent', color: '#2563eb', fontSize: '11px', fontWeight: 800, cursor: 'pointer', padding: 0, textTransform: 'none', letterSpacing: 0 }}
                  >
                    Clear
                  </button>
                </div>
                {searchHistory.map((hist, i) => (
                  <div key={i} onMouseDown={(e) => {
                    e.preventDefault();
                    if (showSharedWorkspaces) setWorkspaceSearch(hist);
                    else if (showTrash) setTrashSearch(hist);
                    else if (showFavourites) setFavSearch(hist);
                    else if (showAnalytics) setAnalyticsSearch(hist);
                    else if (showRecent) setRecentSearch(hist);
                    else { setSearchQuery(hist); setFilePage(1); setFolderPage(1); }
                    saveSearchToHistory(hist);
                    setIsSearchFocused(false);
                  }} style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13.5px', color: '#334155', borderBottom: i < searchHistory.length - 1 ? '1px solid #f1f5f9' : 'none' }} onMouseEnter={e => { e.currentTarget.style.background = '#f0f5ff'; e.currentTarget.style.color = '#2563eb' }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#334155' }}>
                    <HistoryIcon sx={{ fontSize: 15, color: '#94a3b8' }} />
                    {hist}
                  </div>
                ))}
              </div>
            )}
            {showAdvancedSearchTrigger && (
	              <button
	                type="button"
	                className={`tcdn-search-action${hasAdvancedSearch ? ' active' : ''}`}
	                onClick={() => setIsAdvancedSearchOpen(true)}
	                title="Advanced search"
	              >
	                <svg xmlns="http://www.w3.org/2000/svg" height="16px" viewBox="0 -960 960 960" width="16px" fill="currentColor"><path d="M200-160v-280h-80v-80h240v80h-80v280h-80Zm0-440v-200h80v200h-80Zm160 0v-80h80v-120h80v120h80v80H360Zm80 440v-360h80v360h-80Zm240 0v-120h-80v-80h240v80h-80v120h-80Zm0-280v-360h80v360h-80Z"/></svg>
	                <span>Advanced</span>
	              </button>
	            )}
	          </div>
          )}
          <div className="tcdn-topbar-right">
            <ClientOnly>
              <div 
                style={{ position: 'relative', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '38px', height: '38px', borderRadius: '50%', background: '#f1f5f9', transition: 'background 0.15s' }} 
                onClick={() => setShowNotifications(true)} 
                title="Notifications"
                onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'}
                onMouseLeave={e => e.currentTarget.style.background = '#f1f5f9'}
              >
                <NotificationsIcon sx={{ fontSize: 20, color: '#334155' }} />
                {(() => {
                  const unreadCount = notificationStore.notifications.filter(n => !n.read).length;
                  if (unreadCount === 0) return null;
                  return (
                    <div style={{ position: 'absolute', top: -4, right: -4, background: '#ef4444', color: '#fff', fontSize: '10px', fontWeight: 800, padding: '2px 6px', borderRadius: '10px', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </div>
                  );
                })()}
              </div>
            </ClientOnly>            {/* Profile avatar — opens dropdown with Admin Panel + API Tokens + Sign Out */}
            <ClientOnly>
              <div ref={profileRef} className="tcdn-user-pill" onClick={() => setShowProfileDD(p => !p)}>
                <div className="tcdn-avatar">{authStore.user?.username?.[0]?.toUpperCase()}</div>
                <span className="tcdn-username">{authStore.user?.username}</span>
                <ExpandMoreIcon sx={{ fontSize: 13, color: '#334155',  flexShrink: 0  }} />
                {showProfileDD && (
                  <div className="tcdn-profile-dropdown" onClick={e => e.stopPropagation()}>
                    {authStore.isAdmin && (
                      <button className="tcdn-profile-dd-item" onClick={() => { setShowProfileDD(false); router.push('/admin') }}>
                        <svg xmlns="http://www.w3.org/2000/svg" height="14px" viewBox="0 -960 960 960" width="14px" fill="#5c9eff"><path d="M722.5-297.5Q740-315 740-340t-17.5-42.5Q705-400 680-400t-42.5 17.5Q620-365 620-340t17.5 42.5Q655-280 680-280t42.5-17.5ZM680-160q31 0 57-14.5t42-38.5q-22-13-47-20t-52-7q-27 0-52 7t-47 20q16 24 42 38.5t57 14.5ZM480-80q-139-35-229.5-159.5T160-516v-244l320-120 320 120v227q-19-8-39-14.5t-41-9.5v-147l-240-90-240 90v188q0 47 12.5 94t35 89.5Q310-290 342-254t71 60q11 32 29 61t41 52q-1 0-1.5.5t-1.5.5Zm200 0q-83 0-141.5-58.5T480-280q0-83 58.5-141.5T680-480q83 0 141.5 58.5T880-280q0 83-58.5 141.5T680-80ZM480-494Z"/></svg> Admin Panel
                      </button>
                    )}
                    <button className="tcdn-profile-dd-item" onClick={() => { setShowProfileDD(false); openApiTokens() }}>
                      <VpnKeyIcon sx={{ fontSize: 14, color: '#5c9eff' }} /> API Tokens
                    </button>
                    <div className="tcdn-profile-dd-divider" />
                    <button className="tcdn-profile-dd-item danger" onClick={() => { setShowProfileDD(false); handleLogout() }}>
                      <LogoutIcon sx={{ fontSize: 14 }} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </ClientOnly>
          </div>
        </header>

        {/* ── BODY ────────────────────────────────────────────────────────── */}
        <div className="tcdn-body">



          {/* Sidebar */}
          <aside className="tcdn-sidebar" onScroll={() => { setActiveCtx(null); setActiveDropdown(null) }}>

            <button className={`tcdn-sidebar-item ${!currentWorkspace && !showRecent && !showFavourites && !showTrash && !showSharedWorkspaces && !showAnalytics && !showStorageRequests ? 'active' : ''}`} onClick={handleSelectPersonal}>
              <div className="tcdn-sidebar-item-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/></svg>
              </div>
              <span className="tcdn-sidebar-item-label">Personal Drive</span>
            </button>

            
            <button className={`tcdn-sidebar-item ${showRecent ? 'active' : ''}`} onClick={() => { setShowRecent(true); setShowFavourites(false); setShowTrash(false); setShowSharedWorkspaces(false); setShowAnalytics(false); setShowStorageRequests(false); setSearchQuery(''); explorerStore.fetchContents({ recent: true }); }}>
              <div className="tcdn-sidebar-item-icon"><AccessTimeIcon sx={{ fontSize: 20 }} /></div>
              <span className="tcdn-sidebar-item-label">Recent</span>
            </button>

            <button className={`tcdn-sidebar-item ${showFavourites ? 'active' : ''}`} onClick={() => { setShowRecent(false); setShowFavourites(true); setShowTrash(false); setShowSharedWorkspaces(false); setShowAnalytics(false); setShowStorageRequests(false) }}>
              <div className="tcdn-sidebar-item-icon"><StarIcon sx={{ fontSize: 20 }} /></div>
              <span className="tcdn-sidebar-item-label">Favourites</span>
              {favourites.length > 0 && <span className="tcdn-sidebar-badge">{favourites.length}</span>}
            </button>
            
            <button className={`tcdn-sidebar-item ${showSharedWorkspaces ? 'active' : ''}`} onClick={() => { setShowSharedWorkspaces(true); setShowFavourites(false); setShowTrash(false); setShowRecent(false); setShowAnalytics(false); setShowStorageRequests(false); setShowAnalytics(false); setShowStorageRequests(false) }}>
              <div className="tcdn-sidebar-item-icon"><GroupIcon sx={{ fontSize: 20 }} /></div>
              <span className="tcdn-sidebar-item-label">Shared Workspaces</span>
              {workspaceStore.workspaces.length > 0 && <span className="tcdn-sidebar-badge">{workspaceStore.workspaces.length}</span>}
            </button>

           

            <button className={`tcdn-sidebar-item ${showAnalytics ? 'active' : ''}`} onClick={() => { 
                workspaceStore.setCurrentWorkspace(null);
                setShowAnalytics(true); setShowTrash(false); setShowFavourites(false); setShowRecent(false); setShowSharedWorkspaces(false); setShowStorageRequests(false);
            }}>
              <div className="tcdn-sidebar-item-icon"><AssessmentIcon sx={{ fontSize: 20 }} /></div>
              <span className="tcdn-sidebar-item-label">Analytics</span>
            </button>
            
             <button className={`tcdn-sidebar-item ${showTrash ? 'active' : ''}`} onClick={() => { setShowTrash(true); setShowFavourites(false); setShowSharedWorkspaces(false); setShowAnalytics(false); setShowRecent(false); setShowStorageRequests(false); trashStore.fetchTrash() }}>
              <div className="tcdn-sidebar-item-icon"><DeleteIcon sx={{ fontSize: 20 }} /></div>
              <span className="tcdn-sidebar-item-label">Trash</span>
            </button>
            
            <button className={`tcdn-sidebar-item ${showStorageRequests ? 'active' : ''}`} onClick={() => { setShowStorageRequests(true); setShowTrash(false); setShowFavourites(false); setShowSharedWorkspaces(false); setShowAnalytics(false); setShowRecent(false); fetchStorageRequests() }}>
              <div className="tcdn-sidebar-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 -960 960 960" fill="currentColor"><path d="M260-160q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q117 0 198.5 81.5T760-520q69 8 114.5 59.5T920-340q0 75-52.5 127.5T740-160H260Zm0-80h480q42 0 71-29t29-71q0-42-29-71t-71-29h-60v-80q0-83-58.5-141.5T480-720q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41Zm220-240Zm28.5 148.5Q520-343 520-360t-11.5-28.5Q497-400 480-400t-28.5 11.5Q440-377 440-360t11.5 28.5Q463-320 480-320t28.5-11.5ZM440-460h80v-180h-80v180Z"/></svg></div>
              <span className="tcdn-sidebar-item-label">Storage Requests</span>
            </button>

            <div className="tcdn-sidebar-section-label" style={{ marginTop: '24px' }}>USAGE</div>
            <ClientOnly>
              <div className="tcdn-storage-card">
                <div className="tcdn-storage-title"><CloudIcon sx={{ fontSize: 15 }} /> Storage</div>
                <div className="tcdn-donut-wrap">
                  <svg width="88" height="88" viewBox="0 0 90 90">
                    <circle cx="45" cy="45" r="38" fill="none" stroke="#e2e8f0" strokeWidth="9" />
                    <circle cx="45" cy="45" r="38" fill="none" stroke="url(#donutGrad)" strokeWidth="9"
                      strokeDasharray={`${(animatedUsagePercent / 100) * 238.76} 238.76`} strokeLinecap="round" transform="rotate(-90 45 45)" />
                    <defs>
                      <linearGradient id="donutGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#1d4ed8" /><stop offset="100%" stopColor="#5c9eff" />
                      </linearGradient>
                    </defs>
                    <text x="45" y="49" textAnchor="middle" fill="#1e293b" fontSize="13" fontWeight="700" fontFamily="Roboto">{usagePercentRounded}%</text>
                  </svg>
                </div>
                <div className="tcdn-storage-text"><strong>{formatSize(authStore.user?.usedBytes)}</strong> of {formatSize(authStore.user?.quotaBytes)}</div>
                <div className="tcdn-storage-bar-track"><div className="tcdn-storage-bar-fill" style={{ width: `${usagePercent}%` }} /></div>
                <div className="tcdn-storage-sub">Includes items in <span onClick={() => { setShowTrash(true); setShowFavourites(false); setShowSharedWorkspaces(false); trashStore.fetchTrash() }} className="tcdn-link">Trash Bin</span></div>
                
                  {authStore.user?.role !== 'admin' && (
                    <button onClick={openStorageRequestModal} className="tcdn-btn-api" style={{ width: '100%', marginTop: '16px', justifyContent: 'center' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" height="16px" viewBox="0 -960 960 960" width="16px" fill="currentColor"><path d="M480-380Zm80 220H260q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q106 0 184.5 68.5T757-560q-21 0-40.5 4.5T679-543q-8-75-65-126t-134-51q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41h300v80Zm120 0q-17 0-28.5-11.5T640-200v-120q0-17 11.5-28.5T680-360v-40q0-33 23.5-56.5T760-480q33 0 56.5 23.5T840-400v40q17 0 28.5 11.5T880-320v120q0 17-11.5 28.5T840-160H680Zm40-200h80v-40q0-17-11.5-28.5T760-440q-17 0-28.5 11.5T720-400v40Z"/></svg> Get more storage
                    </button>
                  )}

              </div>
            </ClientOnly>
          </aside>

          {/* Main */}
          <main className={`tcdn-main ${isDragging && !isViewer ? 'drag-over' : ''}`}>

            {/* Action row */}
            <div className="tcdn-action-row">
              {/* Breadcrumb */}
              <div className="tcdn-breadcrumb-pill">
                {showSharedWorkspaces ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><GroupIcon sx={{ fontSize: 16 }} /> Shared Workspaces</span>
                ) : showFavourites ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><StarIcon sx={{ fontSize: 16 }} /> Favourites</span>
                ) : showTrash ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><DeleteIcon sx={{ fontSize: 16 }} /> Trash Bin</span>
                ) : showAnalytics ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><AssessmentIcon sx={{ fontSize: 16 }} /> Analytics</span>
                ) : showRecent ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><AccessTimeIcon sx={{ fontSize: 16 }} /> Recent</span>
                ) : showStorageRequests ? (
                  <span style={{ cursor: 'default', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 -960 960 960" fill="currentColor"><path d="M260-160q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q117 0 198.5 81.5T760-520q69 8 114.5 59.5T920-340q0 75-52.5 127.5T740-160H260Zm0-80h480q42 0 71-29t29-71q0-42-29-71t-71-29h-60v-80q0-83-58.5-141.5T480-720q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41Zm220-240Zm28.5 148.5Q520-343 520-360t-11.5-28.5Q497-400 480-400t-28.5 11.5Q440-377 440-360t11.5 28.5Q463-320 480-320t28.5-11.5ZM440-460h80v-180h-80v180Z"/></svg> Storage Requests</span>
                ) : (
                  <>
                    {!currentWorkspace ? (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={handleNavigateHome}><line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/></svg>
                        <span style={{ cursor: 'pointer', color: '#2563eb', whiteSpace: 'nowrap' }} onClick={handleNavigateHome}>Personal Drive</span>
                        {explorerStore.breadcrumb.length > 0 ? (
                          <>
                            <ChevronRightIcon sx={{ fontSize: 12, color: '#475569',  flexShrink: 0  }} />
                            <span
                              style={{ cursor: 'pointer', color: '#2563eb', whiteSpace: 'nowrap' }}
                              onClick={() => { setShowTrash(false); setShowFavourites(false); setShowRecent(false); setShowAnalytics(false); setShowStorageRequests(false); navigateToFolder(null, null) }}
                            >Root</span>
                          </>
                        ) : (
                          <>
                            <ChevronRightIcon sx={{ fontSize: 12, color: '#475569',  flexShrink: 0  }} />
                            <span style={{ cursor: 'default', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap' }}>Root</span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <GroupIcon sx={{ fontSize: 14, color: '#2563eb', cursor: 'pointer', flexShrink: 0 }} onClick={() => { setShowSharedWorkspaces(true); setShowFavourites(false); setShowTrash(false); setShowRecent(false); setShowAnalytics(false); setShowStorageRequests(false) }} />
                        <span style={{ cursor: 'pointer', color: '#2563eb', whiteSpace: 'nowrap' }} onClick={() => { setShowSharedWorkspaces(true); setShowFavourites(false); setShowTrash(false); setShowRecent(false); setShowAnalytics(false); setShowStorageRequests(false) }}>Shared Workspaces</span>
                        
                        <ChevronRightIcon sx={{ fontSize: 12, color: '#475569',  flexShrink: 0  }} />
                        <span 
                          style={{ cursor: explorerStore.breadcrumb.length === 0 ? 'default' : 'pointer', color: explorerStore.breadcrumb.length === 0 ? '#1e293b' : '#2563eb', fontWeight: explorerStore.breadcrumb.length === 0 ? 600 : 'normal', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '5px' }} 
                          onClick={() => { setShowTrash(false); setShowFavourites(false); setShowRecent(false); navigateToFolder(null, null) }}
                        >
                          <WorkIcon sx={{ fontSize: 12, color: explorerStore.breadcrumb.length === 0 ? '#1e293b' : '#2563eb' }} /> {currentWorkspace.name}
                        </span>
                      </>
                    )}

                    {explorerStore.breadcrumb.map((crumb, idx) => (
                      <React.Fragment key={crumb._id + '_' + idx}>
                        <ChevronRightIcon sx={{ fontSize: 12, color: '#475569',  flexShrink: 0  }} />
                        <span style={{ cursor: 'pointer', color: '#2563eb', whiteSpace: 'nowrap' }} onClick={() => { setShowTrash(false); setShowFavourites(false); setShowRecent(false); navigateToFolder(crumb._id, crumb.name) }}>{crumb.name}</span>
                      </React.Fragment>
                    ))}
                  </>
                )}
              </div>

              {!showRecent && !showFavourites && !showTrash && !showAnalytics && !showStorageRequests && (
                <div style={{ display: 'flex', gap: '10px', flexShrink: 0, alignItems: 'center' }}>
                  {showSharedWorkspaces ? (
                    <button suppressHydrationWarning className="tcdn-btn-new" onClick={() => { setWorkspaceSettingsInitialTab('create'); setShowWorkspaceSettings(true); workspaceStore.setCurrentWorkspace(null) }}>
                      <AddIcon sx={{ fontSize: 16 }} /> New Workspace
                    </button>
                  ) : (
                    <>


                      {/* + New dropdown */}
                      {!isViewer && (
                        <DropdownWrapper
                      active={activeDropdown === 'new'}
                      setActive={(v) => setActiveDropdown(v ? 'new' : null)}
                      align="left"
                      trigger={
                        <button suppressHydrationWarning className="tcdn-btn-new" onClick={() => setActiveDropdown(p => p === 'new' ? null : 'new')}>
                          <AddIcon sx={{ fontSize: 16 }} /> New
                        </button>
                      }
                    >
                     
                      <button className="tcdn-dd-item" onClick={() => { triggerUpload(); setActiveDropdown(null) }}>
                        <div className="tcdn-dd-icon"><UploadIcon sx={{ fontSize: 15, color: '#5c9eff' }} /></div> File upload
                      </button>
                      <button className="tcdn-dd-item" onClick={() => { triggerFolderUpload(); setActiveDropdown(null) }}>
                        <div className="tcdn-dd-icon"><DriveFolderUploadIcon sx={{ fontSize: 15, color: '#5c9eff' }} /></div> Folder upload
                      </button>
                      <div className="tcdn-dd-divider" />
                       <button className="tcdn-dd-item" onClick={() => { openNewFolder(); setActiveDropdown(null) }}>
                        <div className="tcdn-dd-icon"><FolderIcon sx={{ fontSize: 15, color: '#5c9eff' }} /></div>New Folder
                      </button>
                      <button className="tcdn-dd-item" onClick={() => { setActiveDropdown(null); setWorkspaceSettingsInitialTab('create'); setShowWorkspaceSettings(true); workspaceStore.setCurrentWorkspace(null) }}>
                        <div className="tcdn-dd-icon"><GroupIcon sx={{ fontSize: 15, color: '#5c9eff' }} /></div> New Workspace
                      </button>
                      
                    </DropdownWrapper>
                  )}

                  {/* Filter dropdown */}
                  <DropdownWrapper
                    active={activeDropdown === 'filter'}
                    setActive={(v) => setActiveDropdown(v ? 'filter' : null)}
                    trigger={
                      <button suppressHydrationWarning className="tcdn-btn-sort" onClick={() => setActiveDropdown(p => p === 'filter' ? null : 'filter')} style={{ marginLeft: '8px' }}>
                        <FilterListIcon sx={{ fontSize: 15 }} /> Filter
                      </button>
                    }
                  >
                    {[['all','All Files'],['folders','Folders'],['image','Images'],['video','Videos'],['audio','Audio'],['pdf','PDFs'],['docs','Documents'],['code','Code'],['binary','Binaries']].map(([val,label]) => (
                      <button key={val} className={`tcdn-dd-item ${filterType===val?'dd-active':''}`} onClick={() => { setFilterType(val); setActiveDropdown(null); }}>
                         {label}
                         {filterType===val && <CheckIcon sx={{ fontSize: 13,  marginLeft:'auto',color:'#2563eb'  }} />}
                      </button>
                    ))}
                  </DropdownWrapper>

                  {/* View & Sort dropdown */}
                  <DropdownWrapper
                    active={activeDropdown === 'sort'}
                    setActive={(v) => setActiveDropdown(v ? 'sort' : null)}
                    wide
                    trigger={
                      <button suppressHydrationWarning className="tcdn-btn-sort" onClick={() => setActiveDropdown(p => p === 'sort' ? null : 'sort')}>
                        <TuneIcon sx={{ fontSize: 15 }} /> View &amp; Sort
                      </button>
                    }
                  >
                    <div className="tcdn-dd-section-label">VIEW</div>
                    {[['medium','Grid',<DashboardIcon key="m" sx={{ fontSize: 14 }} />],['list','List',<ViewListIcon key="l" sx={{ fontSize: 14 }} />],['details','Details',<TableViewIcon key="d" sx={{ fontSize: 14 }} />]].map(([val,label,icon]) => (
                      <button key={val} className={`tcdn-dd-item ${viewMode===val?'dd-active':''}`} onClick={() => setViewMode(val)}>
                        <div className="tcdn-dd-icon">{icon}</div> {label}
                        {viewMode===val && <CheckIcon sx={{ fontSize: 13,  marginLeft:'auto',color:'#2563eb'  }} />}
                      </button>
                    ))}
                    <div className="tcdn-dd-divider"/>
                    <div className="tcdn-dd-section-label">THUMBNAIL SIZE</div>
                    {[['small','Small',<DashboardIcon key="sm" sx={{ fontSize: 12 }} />],['medium','Medium',<DashboardIcon key="md" sx={{ fontSize: 14 }} />],['large','Large',<DashboardIcon key="lg" sx={{ fontSize: 16 }} />],['very-large','Very Large',<FullscreenIcon key="xl" sx={{ fontSize: 14 }} />]].map(([val,label,icon]) => (
                      <button key={val} className={`tcdn-dd-item ${viewMode===val?'dd-active':''}`} onClick={() => setViewMode(val)}>
                        <div className="tcdn-dd-icon">{icon}</div> {label}
                        {viewMode===val && <CheckIcon sx={{ fontSize: 13,  marginLeft:'auto',color:'#2563eb'  }} />}
                      </button>
                    ))}
                    <div className="tcdn-dd-divider"/>
                    <div className="tcdn-dd-section-label">SORT BY</div>
                    {[['name','Name',<TitleIcon key="t" sx={{ fontSize: 14 }} />],['date','Date Modified',<CalendarTodayIcon key="c" sx={{ fontSize: 14 }} />],['size','Size',<StorageIcon key="s" sx={{ fontSize: 14 }} />],['type','Type',<LocalOfferIcon key="l" sx={{ fontSize: 14 }} />]].map(([val,label,icon]) => (
                      <button key={val} className={`tcdn-dd-item ${sortBy===val?'dd-active':''}`} onClick={() => setSortBy(val)}>
                        <div className="tcdn-dd-icon">{icon}</div> {label}
                        {sortBy===val && (sortDir==='asc' ? <ArrowUpwardIcon sx={{ fontSize: 12,  marginLeft:'auto',color:'#2563eb'  }} /> : <ArrowDownwardIcon sx={{ fontSize: 12,  marginLeft:'auto',color:'#2563eb'  }} />)}
                      </button>
                    ))}
                  </DropdownWrapper>

                      {currentWorkspace && (
                        <>
                          <button
                            suppressHydrationWarning
                            className="tcdn-btn-sort"
                            onClick={() => openWorkspaceSettingsModal('general')}
                          >
                            <SettingsIcon sx={{ fontSize: 15 }} /> Settings
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }}
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.html,.json,.xml,.zip,.rar,.7z,.mp3,.wav,.ogg,.exe,.msi,.dmg,.apk,.deb,.rpm,.sh,.bin,.iso,.dll,.appimage,.img,.py,.js,.ts,.jsx,.tsx,.java,.c,.cpp,.cs,.go,.rb,.php,.swift,.kt,.rs,.r,.m,.h,.hpp,.lua,.pl,.scala,.sql,.bash,.yml,.yaml,.toml,.ini,.cfg,.env,.vue,.svelte,.dart"
              onChange={handleUpload} />
            <input ref={folderInputRef} type="file" multiple style={{ display: 'none' }}
              webkitdirectory="" mozdirectory="" onChange={handleUpload} />

            {uploading && (
              <div className="tcdn-upload-bar">
                <AutorenewIcon sx={{ fontSize: 14 }} />
                <span>Uploading {uploadLabel}... {uploadPercent}%</span>
                <div className="tcdn-upload-track"><div className="tcdn-upload-fill" style={{ width: `${uploadPercent}%` }} /></div>
              </div>
            )}

            {/* Search result indicator */}
            {isExplorerView && hasAdvancedSearch && (
              <div style={{ padding: '8px 20px', fontSize: '12.5px', color: '#334155', borderBottom: '1px solid #e8eef6', background: '#f8faff', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <SearchIcon sx={{ fontSize: 13 }} /> Showing results for <strong style={{ color: '#0f172a' }}>&ldquo;{searchSummaryLabel}&rdquo;</strong>
                <span style={{ color: '#475569' }}>— {sortedFolders.length} folders, {sortedImages.length} files</span>
              </div>
            )}

            {/* Content area */}
            <div ref={mainContentRef} onMouseDown={handleMouseDown} className={`tcdn-content-area ${showExplorerLoadingMask ? 'is-transitioning' : ''}`} onScroll={() => { setActiveCtx(null); setActiveDropdown(null); setContextMenu(null); }} onClick={() => { setActiveCtx(null); setActiveDropdown(null) }} onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, type: 'empty', target: null }) }}>
              {showExplorerLoadingMask && <div className="tcdn-loading-mask" aria-hidden="true" />}

              {/* Shared Workspaces View */}
              {showSharedWorkspaces && (
                <div style={{ animation: 'modalIn 0.2s ease' }}>
                  <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '20px' }}>
                  </div>
                  {filteredSharedWorkspaces.length === 0 ? (
                    <div className="tcdn-empty" style={{ height: '40vh' }}>
                      <GroupIcon sx={{ fontSize: 52, color: '#4b6492' }} /><h3 className="tcdn-empty-title">No Shared Workspaces</h3>
                      <p className="tcdn-empty-sub">You are not a member of any shared workspaces yet.</p>
                    </div>
                  ) : (
                    <div className="tcdn-folders-grid">
                      {filteredSharedWorkspaces.map(ws => (
                        <div key={ws._id} className="tcdn-folder-card" onClick={() => { workspaceStore.setCurrentWorkspace(ws); setShowSharedWorkspaces(false); router.push('/dashboard') }}>
                          <div className="tcdn-folder-card-top">
                            <div className="tcdn-folder-icon-wrap"><WorkIcon sx={{ fontSize: 24, color: '#2563eb' }} /></div>
                            <span onClick={e => { 
                              e.stopPropagation(); 
                              // If they are not currently in this workspace, clicking settings might need to switch to it first, 
                              // but let's just set the workspace so the settings modal shows the right one.
                              workspaceStore.setCurrentWorkspace(ws);
                              setWorkspaceSettingsInitialTab('general');
                              setShowWorkspaceSettings(true);
                            }} className="tcdn-3dot">
                              <SettingsIcon sx={{ fontSize: 14 }} />
                            </span>
                          </div>
                          <div className="tcdn-folder-name" title={ws.name}>{ws.name}</div>
                          <div className="tcdn-folder-meta">Role: {ws.members?.find(m => m.userId === (authStore.user?.userId || authStore.user?._id))?.role || 'Member'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              
              {/* Recent View */}
              {showRecent && (
                <div style={{ paddingBottom: '40px' }}>
                  <div className="tcdn-section-header" style={{ marginBottom: '32px' }}>
                  </div>
                  {showRecentSkeleton ? (
                    <div className="tcdn-skeletons list-view" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[...Array(3)].map((_, i) => <div key={i} className="tcdn-skeleton skeleton-list" style={{ height: '56px' }} />)}
                    </div>
                  ) : !explorerStore.loading && recentGroups.length === 0 ? (
                    <div className="tcdn-empty">
                      <AccessTimeIcon sx={{ fontSize: 48, color: '#4b6492' }} />
                      <h3 className="tcdn-empty-title">No recent files</h3>
                      <p className="tcdn-empty-desc">Files you open or modify will appear here.</p>
                    </div>
                  ) : recentGroups.length > 0 ? (
                    <div style={{ position: 'relative', paddingLeft: '28px' }}>
                      {/* Vertical Timeline Track */}
                      <div style={{ position: 'absolute', top: '12px', bottom: '24px', left: '6px', width: '3px', background: 'linear-gradient(to bottom, #3b82f6 0%, #e2e8f0 100%)', borderRadius: '3px' }}></div>
                      
                      {recentGroups.map(([groupName, files], gIdx) => (
                        <div key={groupName} className="tcdn-section" style={{ marginBottom: '56px', position: 'relative' }}>
                          
                          {/* Timeline Node */}
                          <div style={{ position: 'absolute', top: '4px', left: '-27.5px', width: '14px', height: '14px', borderRadius: '50%', background: gIdx === 0 ? '#3b82f6' : '#94a3b8', border: '3px solid #ffffff', boxShadow: gIdx === 0 ? '0 0 0 3px #dbeafe' : 'none', zIndex: 2 }}></div>

                          <div className="tcdn-section-header" style={{ marginBottom: '24px' }}>
                            <div className="tcdn-section-title" style={{ color: '#0f172a', fontSize: '15px', fontWeight: 700, letterSpacing: '0.3px', textTransform: 'uppercase' }}>
                              {groupName} 
                              <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, marginLeft: '12px', background: '#f1f5f9', padding: '3px 10px', borderRadius: '12px', textTransform: 'none' }}>{files.length} items</span>
                            </div>
                          </div>
                          
                          {/* EXACT PERSONAL DRIVE CARD STRUCTURE */}
                          <div className="tcdn-files-grid" style={{ gridTemplateColumns: thumbnailCols[viewMode] || 'repeat(auto-fill, minmax(200px, 1fr))' }}>
                            {files.map((file, idx) => (
                              <div key={file._id + '_' + idx} className="tcdn-file-card tcdn-recent-card" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setContextMenu({ x: e.clientX, y: e.clientY, type: "asset", target: file }) }}>
                                <div className="tcdn-file-thumb" style={{ height:`${thumbH[viewMode] || 140}px` }} onDoubleClick={(e)=>{ e.stopPropagation(); openAsset(file)}}>
                                  {file.type === 'video' ? 
                                    <video src={getInlineAssetUrl(file.cdnUrl, file.updatedAt)} muted onMouseOver={e=>e.target.play()} onMouseOut={e=>{e.target.pause();e.target.currentTime=0}}/> :
                                   (file.type === 'document' || file.type === 'audio' || file.type === 'binary' || file.type === 'code') ? 
                                    <div className="tcdn-doc-thumb"><FileIcon size={48} extension={file.originalName?.split('.').pop()} mimeType={file.mimeType} /></div> :
                                   <img src={getInlineAssetUrl(file.cdnUrl, file.updatedAt)} alt={file.originalName} loading="lazy" />
                                  }
                                  {file.type === 'video' && <div className="tcdn-video-badge"><MovieIcon sx={{ fontSize: 10 }} /></div>}
                                  <div className="tcdn-thumb-overlay" style={{ gap: '12px' }}>
                                    <button className="tcdn-overlay-btn" onClick={(e) => { e.stopPropagation(); openInNewTab(file) }} title="Open in new tab"><OpenInNewIcon sx={{ fontSize: 16 }} /></button>
                                    <button className="tcdn-overlay-btn" onClick={(e) => { e.stopPropagation(); openAsset(file) }} title="Preview"><VisibilityIcon sx={{ fontSize: 16 }} /></button>
                                  </div>
                                </div>
                                {!isViewer && (
                                  <div style={{ position:'absolute', top:'8px', right:'8px', zIndex:10 }}>
                                    <CtxMenu id={file._id} active={activeCtx} setActive={setActiveCtx}
                                      trigger={
                                        <button className="tcdn-3dot" onClick={(e) => e.stopPropagation()}>
                                          <MoreVertIcon sx={{ fontSize: 14 }} />
                                        </button>
                                      }
                                    >
                                      <button className="tcdn-ctx-item" onClick={(e) => { e.stopPropagation(); copyUrl(file); setActiveCtx(null); }}><ContentCopyIcon sx={{ fontSize: 13 }} /> Copy URL</button>
                                      <button className="tcdn-ctx-item" onClick={(e) => { e.stopPropagation(); openReplaceImage(file); setActiveCtx(null); }}><AutorenewIcon sx={{ fontSize: 13 }} /> Replace File</button>
                                      <button className="tcdn-ctx-item" onClick={(e) => { e.stopPropagation(); openRenameImage(file); setActiveCtx(null); }}><EditIcon sx={{ fontSize: 13 }} /> Rename</button>
                                      <button className="tcdn-ctx-item" onClick={(e) => { e.stopPropagation(); openMoveImage(file); setActiveCtx(null); }}><FolderIcon sx={{ fontSize: 13 }} /> Move</button>
                                      <button className="tcdn-ctx-item" onClick={(e) => { e.stopPropagation(); toggleFavourite(file); setActiveCtx(null); }}><StarIcon sx={{ fontSize: 13, color: isFavourited(file._id) ? '#f59e0b' : '#475569' }} /> {isFavourited(file._id) ? 'Unfavourite' : 'Favourite'}</button>
                                      <div className="tcdn-ctx-divider"></div>
                                        <button className="tcdn-ctx-item danger" onClick={(e) => { e.stopPropagation(); confirmDeleteImage(file); setActiveCtx(null); }}><DeleteIcon sx={{ fontSize: 13 }} /> Move to Trash</button>
                                    </CtxMenu>
                                  </div>
                                )}
                                <div className="tcdn-file-card-bottom" onDoubleClick={(e)=>{ e.stopPropagation(); openAsset(file)}}>
                                  <div className="tcdn-file-name" title={file.originalName}>{file.originalName}</div>
                                  <div className="tcdn-file-meta">
                                    <span>{formatSize(file.size)}</span>
                                    <span className="tcdn-recent-meta-separator" aria-hidden="true">•</span>
                                    <span>Accessed {formatDate(file.lastAccessedAt)}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}

              {/* Favourites View */}
              {showFavourites && (
                <div>
                  <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '20px' }}>
                    {favourites.length > 0 && <span style={{ fontSize: '12px', color: '#334155' }}>{favourites.length} item{favourites.length !== 1 ? 's' : ''}</span>}
                  </div>
                  {favourites.length === 0 ? (
                    <div className="tcdn-empty" style={{ height: '40vh' }}>
                      <StarIcon sx={{ fontSize: 52, color: '#4b6492' }} /><h3 className="tcdn-empty-title">No favourites yet</h3>
                      <p className="tcdn-empty-sub">Use the ··· menu on any folder or file to star it here</p>
                    </div>
                  ) : (
                    <div className="tcdn-favourites-grid">
                      {favourites.map((fav, idx) => (
                        <div key={fav._id + '_' + idx} className="tcdn-fav-card" onClick={() => {
                          if (fav.type === 'folder') {
                            explorerStore.navigateTo(fav._id, fav.name); setShowFavourites(false)
                          } else {
                            openAsset({ ...fav, type: fav.mimeType?.startsWith('image') ? 'image' : fav.mimeType?.startsWith('video') ? 'video' : 'document', originalName: fav.name || fav.originalName })
                          }
                        }} style={{ cursor: 'pointer' }}>
                          <button className="tcdn-fav-star" onClick={e => { e.stopPropagation(); toggleFavourite(fav) }} title="Remove"><StarIcon sx={{ fontSize: 13, color: '#f59e0b' }} /></button>
                          <div className="tcdn-fav-icon">{fav.type === 'folder' ? <FolderIcon sx={{ fontSize: 40, color: '#2563eb' }} /> : <DescriptionIcon sx={{ fontSize: 36, color: '#5c9eff' }} />}</div>
                          <div className="tcdn-fav-name" title={fav.name||fav.originalName}>{fav.name||fav.originalName}</div>
                          <div className="tcdn-fav-type">{fav.type==='folder'?'Folder':(fav.originalName?.split('.').pop()?.toUpperCase() || fav.mimeType?.split('/')[1]?.split('.').pop()?.toUpperCase() || 'File')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Analytics View */}
              {showAnalytics && (() => {
                const tabBtnStyle = (active) => ({
                  padding: '8px 18px', border: active ? 'none' : '1.5px solid #e2e8f0',
                  background: active ? '#2563eb' : '#fff', color: active ? '#fff' : '#475569',
                  borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer',
                  boxShadow: active ? '0 2px 8px rgba(37,99,235,0.25)' : 'none',
                  transition: 'all 0.2s', fontFamily: 'inherit',
                })

                // Determine files to show in All/Top10 tab
                const displayFiles = analyticsTab === 'all'
                  ? (analyticsSearchResults !== null ? analyticsSearchResults : dbAllFiles)
                  : topFiles

                const maxViews = Math.max(1, ...displayFiles.map(f => f.views || 0))
                const totalViewsAll = insights?.total_views || 0

                // Loading state
                if (!dbReady) {
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '40vh', gap: '16px', color: '#64748b' }}>
                      <div style={{ width: 40, height: 40, border: '3px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                      <style>{`@keyframes spin{100%{transform:rotate(360deg)}}`}</style>
                      <span style={{ fontSize: '14px', fontWeight: 600 }}>
                        {dbInitialising ? 'Initialising analytics…' : 'Loading analytics data…'}
                      </span>
                    </div>
                  )
                }

                return (
                  <div>
                    {/* Tab Bar */}
                    <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {[['all','All Files'],['top10','Top 10'],['bytype','By Type'],['insights','Insights']].map(([key, label]) => (
                          <button key={key} onClick={() => setAnalyticsTab(key)} style={tabBtnStyle(analyticsTab === key)}>{label}</button>
                        ))}
                      </div>
                    </div>

                    {/* ── All Files + Top 10 shared list ── */}
                    {(analyticsTab === 'all' || analyticsTab === 'top10') && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {displayFiles.length === 0 && (
                          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', background: '#fff', borderRadius: '20px', border: '2px dashed #cbd5e1' }}>
                            <AssessmentIcon sx={{ fontSize: 56, color: '#e2e8f0', marginBottom: '16px', display: 'block', margin: '0 auto 16px' }} />
                            <div style={{ fontSize: '16px', fontWeight: 600, color: '#475569' }}>
                              {analyticsTab === 'top10' ? 'No views recorded yet.' : 'No files found.'}
                            </div>
                            <div style={{ fontSize: '13px', marginTop: '6px' }}>Direct asset renders and dashboard previews are counted.</div>
                          </div>
                        )}
                        {displayFiles.map((file, idx) => {
                          const percent = ((file.views || 0) / maxViews) * 100
                          const ext = file.ext || file.name?.split('.').pop()?.toLowerCase() || ''
                          let badge = null
                          if (analyticsTab === 'top10' && idx < 3) {
                            const badgeStyle = { color: '#fff', width: 22, height: 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginLeft: '8px' }
                            const badgePresets = [
                              { Icon: EmojiEventsIcon, background: 'linear-gradient(135deg,#fbbf24,#f59e0b)', shadow: '0 2px 6px rgba(245,158,11,0.4)' },
                              { Icon: EmojiEventsIcon, background: 'linear-gradient(135deg,#cbd5e1,#94a3b8)', shadow: '0 2px 6px rgba(148,163,184,0.4)' },
                              { Icon: EmojiEventsIcon, background: 'linear-gradient(135deg,#d97706,#b45309)', shadow: '0 2px 6px rgba(180,83,9,0.4)' },
                            ]
                            const { Icon, background, shadow } = badgePresets[idx]
                            badge = <div style={{ ...badgeStyle, background, boxShadow: shadow }}><Icon sx={{ fontSize: 14 }} /></div>
                          }
                          const assetObj = analyticsData.find(a => a._id === file.id) || { _id: file.id, originalName: file.name, mimeType: file.mime_type }
                          return (
                            <div key={file.id + '_' + idx}
                              style={{ background: '#fff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 1px 6px rgba(15,23,42,0.04)' }}
                              onClick={() => openAsset(assetObj)}
                              onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(15,23,42,0.09)'; e.currentTarget.style.borderColor = '#c7d7fc' }}
                              onMouseOut={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 6px rgba(15,23,42,0.04)'; e.currentTarget.style.borderColor = '#e2e8f0' }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                                <div style={{ fontSize: '15px', fontWeight: 800, color: '#c7d5ef', width: '26px', textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{idx + 1}.</div>
                                <div style={{ width: 46, height: 46, borderRadius: '12px', background: 'linear-gradient(135deg,#eff6ff,#dbeafe)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  <FileIcon size={26} extension={ext} mimeType={file.mime_type} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '320px' }}>{file.name}</div>
                                    {badge}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#2563eb', background: '#eff6ff', padding: '2px 8px', borderRadius: '5px', fontWeight: 600 }}>
                                      <FolderIcon sx={{ fontSize: 12 }} /> {file.folder_name || 'Root'}
                                    </span>
                                    <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{ext}</span>
                                  </div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: '130px', flexShrink: 0 }}>
                                <div style={{ fontSize: '20px', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                                  {(file.views || 0).toLocaleString()} <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px' }}>Views</span>
                                </div>
                                <div style={{ width: '100%', height: '5px', background: '#f1f5f9', borderRadius: '5px', marginTop: '8px', overflow: 'hidden' }}>
                                  <div style={{ width: `${percent}%`, height: '100%', background: 'linear-gradient(90deg,#60a5fa,#2563eb)', borderRadius: '5px', transition: 'width 0.6s ease-out' }} />
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* ── By Type tab ── */}
                    {analyticsTab === 'bytype' && (
                      <div>
                        <div style={{ marginBottom: '16px', fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                          Counts reflect successful direct renders and dashboard previews per file type.
                        </div>
                        {typeBreakdown.length === 0 ? (
                          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', background: '#fff', borderRadius: '20px', border: '2px dashed #cbd5e1' }}>
                            <AssessmentIcon sx={{ fontSize: 56, color: '#e2e8f0', display: 'block', margin: '0 auto 16px' }} />
                            <div style={{ fontSize: '16px', fontWeight: 600 }}>No data yet</div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {typeBreakdown.map((row, idx) => {
                              const maxT = Math.max(1, ...typeBreakdown.map(r => r.total_views || 0))
                              const pct = ((row.total_views || 0) / maxT) * 100
                              const colors = ['#2563eb','#7c3aed','#0891b2','#059669','#d97706','#dc2626','#db2777','#64748b']
                              const color = colors[idx % colors.length]
                              return (
                                <div key={row.file_type} style={{ background: '#fff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '16px 20px', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                                      <span style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{row.file_type || 'Unknown'}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '24px', fontSize: '13px', fontWeight: 700 }}>
                                      <span style={{ color: '#475569' }}>{Number(row.total_files || 0).toLocaleString()} <span style={{ color: '#94a3b8', fontWeight: 500, fontSize: '11px' }}>files</span></span>
                                      <span style={{ color }}>{Number(row.total_views || 0).toLocaleString()} <span style={{ color: '#94a3b8', fontWeight: 500, fontSize: '11px' }}>views</span></span>
                                    </div>
                                  </div>
                                  <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '8px', overflow: 'hidden' }}>
                                    <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '8px', transition: 'width 0.6s ease-out', opacity: 0.85 }} />
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ── Insights tab ── */}
                    {analyticsTab === 'insights' && (
                      <div>
                        {!insights ? (
                          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b' }}>Loading insights…</div>
                        ) : (
                          <div>
                            {/* Summary stat cards */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                              {[
                                { label: 'Total Files', value: Number(insights.total_files || 0).toLocaleString(), Icon: FolderIcon, color: '#2563eb', bg: '#eff6ff' },
                                { label: 'Total Views', value: Number(insights.total_views || 0).toLocaleString(), Icon: VisibilityIcon, color: '#7c3aed', bg: '#f5f3ff' },
                                { label: 'Unique File Types', value: Number(insights.unique_types || 0).toLocaleString(), Icon: CategoryIcon, color: '#0891b2', bg: '#ecfeff' },
                                { label: 'Peak Views (1 File)', value: Number(insights.max_views || 0).toLocaleString(), Icon: LocalFireDepartmentIcon, color: '#d97706', bg: '#fffbeb' },
                              ].map(card => (
                                <div key={card.label} style={{ background: '#fff', borderRadius: '16px', border: '1.5px solid #e2e8f0', padding: '20px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                                    <div style={{ width: 38, height: 38, borderRadius: '10px', background: card.bg, color: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><card.Icon sx={{ fontSize: 20 }} /></div>
                                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{card.label}</span>
                                  </div>
                                  <div style={{ fontSize: '28px', fontWeight: 900, color: card.color, letterSpacing: '-1px' }}>{card.value}</div>
                                </div>
                              ))}
                            </div>

                            {/* Top file & top type */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                              <div style={{ background: '#fff', borderRadius: '16px', border: '1.5px solid #e2e8f0', padding: '20px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}><EmojiEventsIcon sx={{ fontSize: 14 }} /> Most Requested File</div>
                                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{insights.top_file || '—'}</div>
                              </div>
                              <div style={{ background: '#fff', borderRadius: '16px', border: '1.5px solid #e2e8f0', padding: '20px 24px', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}><AssessmentIcon sx={{ fontSize: 14 }} /> Top File Type by Views</div>
                                <div style={{ fontWeight: 900, color: '#2563eb', fontSize: '22px', textTransform: 'uppercase' }}>{insights.top_type || '—'}</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })()}



              {/* Trash View */}
              {showTrash && (
                <div>
                  <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '20px', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      {visibleTrashKeys.length > 0 && !trashStore.loading && (
                        <>
                          <button
                            type="button"
                            onClick={toggleAllVisibleTrashSelection}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', background: '#fff', color: '#334155', border: '1.5px solid #e2e8f0', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                          >
                            <input
                              type="checkbox"
                              checked={allVisibleTrashSelected}
                              readOnly
                              style={{ accentColor: '#2563eb', cursor: 'pointer' }}
                            />
                            {allVisibleTrashSelected ? 'Unselect All' : 'Select All'}
                          </button>
                          {(selectedTrashKeys.length > 0 || someVisibleTrashSelected) && (
                            <span style={{ fontSize: '12.5px', color: '#334155', fontWeight: 600 }}>
                              {selectedTrashKeys.length} selected
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', marginLeft: 'auto' }}>
                      {selectedTrashKeys.length > 0 && !trashStore.loading && (
                        <>
                          <button
                            type="button"
                            disabled={trashBulkProcessing}
                            onClick={handleBulkRestoreTrash}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#f0f6ff', color: '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: trashBulkProcessing ? 'not-allowed' : 'pointer', opacity: trashBulkProcessing ? 0.7 : 1, fontFamily: 'inherit' }}
                          >
                            <UndoIcon sx={{ fontSize: 12 }} /> Restore Selected
                          </button>
                          <button
                            type="button"
                            disabled={trashBulkProcessing}
                            onClick={handleBulkDeleteTrash}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: trashBulkProcessing ? 'not-allowed' : 'pointer', opacity: trashBulkProcessing ? 0.7 : 1, fontFamily: 'inherit' }}
                          >
                            <DeleteIcon sx={{ fontSize: 12 }} /> Delete Selected
                          </button>
                        </>
                      )}
                      {(trashStore.trashedFolders.length > 0 || trashStore.trashedImages.length > 0) && !trashStore.loading && (
                        <button
                          type="button"
                          onClick={async () => {
                            const c = await ask({ title: 'Empty Trash?', message: 'This permanently deletes everything in trash.', confirmText: 'Empty Everything', isDanger: true, typeToConfirmString: 'DELETE' })
                            if (c) {
                              try {
                                await trashStore.emptyTrash()
                                clearTrashSelection()
                                toast.success('Trash emptied')
                              } catch {
                                toast.error('Failed')
                              }
                            }
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#fef2f2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
                        >
                          <DeleteIcon sx={{ fontSize: 12 }} /> Empty Trash
                        </button>
                      )}
                    </div>
                  </div>
                  {showTrashSkeleton ? (
                    <>
                      {viewMode === 'list' ? (
                        <div className="tcdn-skeletons list-view" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {[...Array(6)].map((_, i) => <div key={i} className="tcdn-skeleton skeleton-list" />)}
                        </div>
                      ) : (
                        <div className="tcdn-skeletons grid-view">
                          {[...Array(6)].map((_, i) => <div key={i} className="tcdn-skeleton skeleton-file" />)}
                        </div>
                      )}
                    </>
                  ) : (!trashStore.loading && filteredTrashFolders.length === 0 && filteredTrashImages.length === 0) ? (
                    <div className="tcdn-empty" style={{ height: '40vh' }}>
                      <InboxIcon sx={{ fontSize: 52, color: '#4b6492' }} />
                      <h3 className="tcdn-empty-title">Your trash is empty</h3>
                      <p className="tcdn-empty-sub">Deleted items will appear here before being removed forever.</p>
                    </div>
                  ) : (filteredTrashFolders.length > 0 || filteredTrashImages.length > 0) ? (
                    <div style={{ background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(15,23,42,0.06)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                        <thead><tr style={{ background: '#f8faff' }}>
                          <th style={{ padding: '12px 16px', width: '52px', textAlign: 'center', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>
                            <input
                              type="checkbox"
                              checked={allVisibleTrashSelected}
                              onChange={toggleAllVisibleTrashSelection}
                              disabled={visibleTrashKeys.length === 0}
                              style={{ accentColor: '#2563eb', cursor: visibleTrashKeys.length === 0 ? 'not-allowed' : 'pointer' }}
                            />
                          </th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>Item Name</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>Type</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>Size</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>Deleted</th>
                          <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 700, color: '#475569', letterSpacing: '1px', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0' }}>Actions</th>
                        </tr></thead>
                        <tbody>
                          {filteredTrashFolders.map(folder => (
                            <tr key={folder._id} style={{ borderBottom: '1px solid #f0f5ff', background: selectedTrashKeys.includes(`folder:${folder._id}`) ? '#f8fbff' : '#fff' }}>
                              <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  checked={selectedTrashKeys.includes(`folder:${folder._id}`)}
                                  onChange={() => toggleTrashSelection('folder', folder._id)}
                                  style={{ accentColor: '#2563eb', cursor: 'pointer' }}
                                />
                              </td>
                              <td style={{ padding: '12px 16px', fontWeight: 600, color: '#1e293b' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <FolderIcon sx={{ fontSize: 16, color: '#fbbf24' }} />
                                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span>{folder.name}</span>
                                    {folder.absolutePath && (
                                      <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 500, marginTop: '2px', textTransform: 'none', letterSpacing: '0' }}>{folder.absolutePath}</span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: '12px 16px' }}><span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '6px', background: '#fffbeb', color: '#d97706' }}>Folder</span></td>
                              <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#334155' }}>—</td>
                              <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#334155' }}>{new Date(folder.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                              <td style={{ padding: '12px 16px' }}>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                  <button onClick={async () => { try { await trashStore.restoreItem(folder._id, 'folder'); toast.success('Restored') } catch { toast.error('Failed') } }} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', background: '#f0f6ff', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '12px', fontWeight: 600, fontFamily: 'inherit' }}><UndoIcon sx={{ fontSize: 13 }} /> Restore</button>
                                  <button onClick={async () => { const c = await ask({ title: 'Delete Permanently?', message: 'This cannot be undone.', confirmText: 'Delete', isDanger: true }); if (c) { try { await trashStore.permanentDelete(folder._id, 'folder'); toast.success('Deleted') } catch { toast.error('Failed') } } }} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', background: '#fef2f2', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '12px', fontWeight: 600, fontFamily: 'inherit' }}><DeleteIcon sx={{ fontSize: 13 }} /> Delete</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {filteredTrashImages.map(image => (
                            <tr key={image._id} style={{ borderBottom: '1px solid #f0f5ff', background: selectedTrashKeys.includes(`image:${image._id}`) ? '#f8fbff' : '#fff' }}>
                              <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                <input
                                  type="checkbox"
                                  checked={selectedTrashKeys.includes(`image:${image._id}`)}
                                  onChange={() => toggleTrashSelection('image', image._id)}
                                  style={{ accentColor: '#2563eb', cursor: 'pointer' }}
                                />
                              </td>
                              <td style={{ padding: '12px 16px', fontWeight: 600, color: '#1e293b' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <DescriptionIcon sx={{ fontSize: 16, color: '#5c9eff' }} />
                                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span>{image.originalName}</span>
                                    {image.absolutePath && (
                                      <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 500, marginTop: '2px', textTransform: 'none', letterSpacing: '0' }}>{image.absolutePath}</span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: '12px 16px' }}><span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '6px', background: '#f0f6ff', color: '#2563eb' }}>{image.mimeType?.split('/')[1]?.toUpperCase() || 'FILE'}</span></td>
                            <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#334155' }}>{formatSize(image.size)}</td>
                              <td style={{ padding: '12px 16px', fontSize: '12.5px', color: '#334155' }}>{new Date(image.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                              <td style={{ padding: '12px 16px' }}>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                  <button onClick={async () => { try { await trashStore.restoreItem(image._id, 'image'); toast.success('Restored') } catch { toast.error('Failed') } }} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', background: '#f0f6ff', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '12px', fontWeight: 600, fontFamily: 'inherit' }}><UndoIcon sx={{ fontSize: 13 }} /> Restore</button>
                                  <button onClick={async () => { const isTop10 = analyticsData.filter(img => img.views > 0).slice(0, 10).some(img => img._id === image._id); const askOptions = { title: 'Delete Permanently?', message: isTop10 ? 'This is a Top 10 most used asset! This cannot be undone.' : 'This cannot be undone.', confirmText: 'Delete', isDanger: true, ...(isTop10 && { typeToConfirmString: 'DELETE' }) }; const c = await ask(askOptions); if (c) { try { await trashStore.permanentDelete(image._id, 'image'); toast.success('Deleted') } catch { toast.error('Failed') } } }} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', background: '#fef2f2', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '12px', fontWeight: 600, fontFamily: 'inherit' }}><DeleteIcon sx={{ fontSize: 13 }} /> Delete</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Storage Requests View */}
              {showStorageRequests && (
                <div>
                  <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  </div>

                  {storageRequestsData.length === 0 ? (
                    <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', background: '#fff', borderRadius: '20px', border: '2px dashed #cbd5e1' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 -960 960 960" fill="#e2e8f0" style={{ marginBottom: '16px' }}><path d="M260-160q-91 0-155.5-63T40-377q0-78 47-139t123-78q25-92 100-149t170-57q117 0 198.5 81.5T760-520q69 8 114.5 59.5T920-340q0 75-52.5 127.5T740-160H260Zm0-80h480q42 0 71-29t29-71q0-42-29-71t-71-29h-60v-80q0-83-58.5-141.5T480-720q-83 0-141.5 58.5T280-520h-20q-58 0-99 41t-41 99q0 58 41 99t99 41Zm220-240Zm28.5 148.5Q520-343 520-360t-11.5-28.5Q497-400 480-400t-28.5 11.5Q440-377 440-360t11.5 28.5Q463-320 480-320t28.5-11.5ZM440-460h80v-180h-80v180Z"/></svg>
                      <div style={{ fontSize: '16px', fontWeight: 600, color: '#475569' }}>No storage requests found.</div>
                      <div style={{ fontSize: '13px', marginTop: '6px' }}>Your storage quota requests will appear here.</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {storageRequestsData.filter(req => !dismissedRequests.includes(req._id)).length === 0 && (
                        <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>No new requests.</div>
                      )}
                      {storageRequestsData.filter(req => !dismissedRequests.includes(req._id)).map((req, idx) => {
                        const isApproved = req.status === 'Approved';
                        const isRejected = req.status === 'Rejected';
                        const isPending = req.status === 'Pending';
                        
                        return (
                          <div key={req._id || idx} style={{
                            background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', 
                            borderLeft: `5px solid ${isApproved ? '#10b981' : isRejected ? '#ef4444' : '#f59e0b'}`,
                            padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px',
                            boxShadow: '0 2px 8px rgba(15,23,42,0.02)', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            position: 'relative'
                          }}
                          onMouseOver={e=>{e.currentTarget.style.transform='translateX(4px)'; e.currentTarget.style.boxShadow='0 8px 16px rgba(15,23,42,0.06)'; e.currentTarget.style.borderColor='#cbd5e1'}}
                          onMouseOut={e=>{e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='0 2px 8px rgba(15,23,42,0.02)'; e.currentTarget.style.borderColor='#e2e8f0'; e.currentTarget.style.borderLeftColor=isApproved ? '#10b981' : isRejected ? '#ef4444' : '#f59e0b'}}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px' }}>
                              
                              {/* 1. User Info */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', width: '250px', flexShrink: 0 }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontWeight: 800, fontSize: '16px', flexShrink: 0, boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.6)' }}>
                                  {req.username?.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '15px', letterSpacing: '-0.3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: '1' }}>{req.username}</div>
                                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, lineHeight: '1' }}>{new Date(req.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                </div>
                              </div>
                              
                              {/* 2. Quotas */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', flex: 1 }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end' }}>
                                  <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '15px', lineHeight: '1' }}>{req.currentQuotaMB} <span style={{fontSize:'12px', fontWeight: 600, color: '#94a3b8'}}>MB</span></span>
                                  <span style={{ color: '#64748b', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: '1' }}>Current Quota</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', color: '#cbd5e1' }}>
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                  <span style={{ fontWeight: 800, color: '#1d4ed8', fontSize: '15px', lineHeight: '1' }}>{req.requestedQuotaMB} <span style={{fontSize:'12px', fontWeight: 600, color: '#93c5fd'}}>MB</span></span>
                                  <span style={{ color: '#3b82f6', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: '1' }}>Requested Quota</span>
                                </div>
                              </div>
                              
                              {/* 3. Status Badge */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', flex: 1, paddingLeft: '40px' }}>
                                <span style={{
                                  padding: '6px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', letterSpacing: '0.5px', textTransform: 'uppercase',
                                  background: isApproved ? '#ecfdf5' : isRejected ? '#fef2f2' : '#fffbeb',
                                  color: isApproved ? '#059669' : isRejected ? '#dc2626' : '#d97706',
                                  lineHeight: '1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                  {req.status}
                                </span>
                              </div>
                              
                              {/* 4. Actions */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', width: '200px', justifyContent: 'flex-end', flexShrink: 0 }}>
                                {authStore.user?.role === 'admin' && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
                                    {isPending ? (
                                      <>
                                        <button 
                                          disabled={adminStorageProcessing} 
                                          onClick={() => { setAdminStorageAction({ reqId: req._id, action: 'approve' }); setAdminStorageQuota(req.requestedQuotaMB); }} 
                                          style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 6px rgba(22,163,74,0.3)', transition: 'all 0.2s', opacity: adminStorageProcessing ? 0.7 : 1 }}
                                          onMouseOver={e => e.currentTarget.style.filter = 'brightness(1.1)'}
                                          onMouseOut={e => e.currentTarget.style.filter = 'none'}
                                        >
                                          <CheckIcon sx={{ fontSize: 16 }} /> Approve
                                        </button>
                                        <button 
                                          disabled={adminStorageProcessing} 
                                          onClick={() => { setAdminStorageAction({ reqId: req._id, action: 'reject' }); }} 
                                          style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#fff', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: '8px', padding: '7px 13px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', opacity: adminStorageProcessing ? 0.7 : 1 }}
                                          onMouseOver={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#ef4444' }}
                                          onMouseOut={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#fca5a5' }}
                                        >
                                          <CloseIcon sx={{ fontSize: 16 }} /> Reject
                                        </button>
                                      </>
                                    ) : (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', fontWeight: 700, padding: '6px 10px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                          <CheckIcon sx={{ fontSize: 14, color: '#94a3b8' }} /> Processed
                                        </span>
                                        <button 
                                          onClick={() => deleteStorageRequest(req._id)}
                                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', background: '#fff', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: '6px', cursor: 'pointer', transition: 'all 0.2s' }}
                                          title="Delete Request"
                                          onMouseOver={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#ef4444' }}
                                          onMouseOut={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#fca5a5' }}
                                        >
                                          <DeleteIcon sx={{ fontSize: 16 }} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                                
                              </div>
                            </div>
                            
                            {(req.reason || req.adminRemarks || (isApproved && req.approvedQuotaMB)) && (
                              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '24px', paddingTop: '12px', borderTop: '1px dashed #e2e8f0', fontSize: '12px' }}>
                                {req.reason && authStore.user?.role === 'admin' && (
                                  <div style={{ color: '#475569' }}><strong style={{ color: '#1e293b' }}>Reason:</strong> {req.reason}</div>
                                )}
                                {req.adminRemarks && authStore.user?.role !== 'admin' && (
                                  <div style={{ color: isApproved ? '#059669' : isRejected ? '#dc2626' : '#64748b' }}><strong style={{ color: '#1e293b' }}>Remarks:</strong> {req.adminRemarks}</div>
                                )}
                                {isApproved && req.approvedQuotaMB && (
                                  <div style={{ color: '#059669', fontWeight: 600 }}>Approved Quota: {req.approvedQuotaMB} MB</div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {isExplorerView && showExplorerSkeleton && (
                <>
                  {viewMode === 'list' ? (
                    <div className="tcdn-skeletons list-view" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[...Array(10)].map((_, i) => <div key={i} className="tcdn-skeleton skeleton-list" />)}
                    </div>
                  ) : (
                    <div className="tcdn-skeletons grid-view">
                      {[...Array(8)].map((_, i) => <div key={i} className="tcdn-skeleton skeleton-file" />)}
                    </div>
                  )}
                </>
              )}

              {isExplorerView && !explorerStore.loading && isEmpty && !hasAdvancedSearch && (
                <div className="tcdn-empty">
                  <div className="tcdn-empty-illustration"><img src="/cloud-empty.png" alt="Empty folder" /></div>
                  <h3 className="tcdn-empty-title">This folder is empty</h3>
                  <p className="tcdn-empty-sub">Drag files here or use the + New button to upload</p>
                  {!isViewer && <button suppressHydrationWarning className="tcdn-btn-upload-empty" onClick={triggerUpload}><UploadIcon sx={{ fontSize: 16 }} /> Upload</button>}
                </div>
              )}

              {isExplorerView && !explorerStore.loading && hasAdvancedSearch && sortedFolders.length === 0 && sortedImages.length === 0 && (
                <div className="tcdn-empty">
                  <SearchIcon sx={{ fontSize: 48, color: '#4b6492' }} />
                  <h3 className="tcdn-empty-title">No results found</h3>
                  <p className="tcdn-empty-sub">No items match &ldquo;{searchSummaryLabel}&rdquo;</p>
                </div>
              )}

              {/* Grid view */}
              {isExplorerView && !showExplorerSkeleton && hasExplorerItems && (viewMode === 'small' || viewMode === 'medium' || viewMode === 'large' || viewMode === 'very-large') && (
                <>
                  {pagedFolders.length > 0 && (
                    <div className="tcdn-section">
                      <div className="tcdn-section-header">
                        <div className="tcdn-section-title">Folders</div>
                        <Pagination current={folderPage} total={folderTotalPages} onChange={setFolderPage}/>
                      </div>
                      <div className="tcdn-folders-grid">
                        {pagedFolders.map((folder, idx) => (
                          <div key={folder._id + '_' + idx} data-id={folder._id} className={`tcdn-folder-card ${explorerStore.selectedIds.includes(folder._id) ? 'selected' : ''}`} onDoubleClick={() => navigateToFolder(folder._id, folder.name)} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => {
    if (e.ctrlKey || e.metaKey) explorerStore.toggleSelectedId(folder._id);
    else if (!e.shiftKey) explorerStore.setSelectedIds([folder._id]);
}}>
                            <div className="tcdn-folder-card-top">
                              <div className="tcdn-folder-icon-wrap"><FolderIcon sx={{ fontSize: 48, color: '#2563eb' }} /></div>
                              {!isViewer && (
                                <CtxMenu id={folder._id} active={activeCtx} setActive={setActiveCtx}
                                  trigger={
                                    <button className="tcdn-3dot" onClick={(e) => e.stopPropagation()}>
                                      <MoreVertIcon sx={{ fontSize: 14 }} />
                                    </button>
                                  }
                                >
                                  {folder.isTrashed ? [
                                      <button key="restore" className="tcdn-ctx-item" onClick={()=>{trashStore.restoreItem(folder._id, 'folder');setActiveCtx(null)}}><UndoIcon sx={{ fontSize: 13 }} /> Restore</button>,
                                      <button key="pdel" className="tcdn-ctx-item danger" onClick={()=>{trashStore.permanentDelete(folder._id, 'folder');setActiveCtx(null)}}><DeleteIcon sx={{ fontSize: 13 }} /> Delete Permanently</button>
                                  ] : [
                                      <button key="ren" className="tcdn-ctx-item" onClick={() => { openRenameFolder(folder); setActiveCtx(null) }}><EditIcon sx={{ fontSize: 13 }} /> Rename</button>,
                                      <button key="mov" className="tcdn-ctx-item" onClick={() => { openMoveFolderModal(folder); setActiveCtx(null) }}><FolderIcon sx={{ fontSize: 13 }} /> Move</button>,
                                      <button key="fav" className="tcdn-ctx-item" onClick={() => { toggleFavourite(folder); setActiveCtx(null) }}>
                                        <StarIcon sx={{ fontSize: 13, color: isFavourited(folder._id)?'#f59e0b':'#475569' }} /> {isFavourited(folder._id)?'Unfavourite':'Favourite'}
                                      </button>,
                                      <div key="div" className="tcdn-ctx-divider"/>,
                                      <button key="del" className="tcdn-ctx-item danger" onClick={() => { confirmDeleteFolder(folder); setActiveCtx(null) }}><DeleteIcon sx={{ fontSize: 13 }} /> Delete</button>
                                  ]}
                                </CtxMenu>
                              )}
                            </div>
                            <div className="tcdn-folder-name" title={folder.name} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {folder.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folder.name}</span>
                            </div>
                            <div className="tcdn-folder-meta">{folder.itemCount !== undefined ? `${folder.itemCount} items · ` : ''}Updated {formatDate(folder.updatedAt || folder.createdAt)}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {pagedImages.length > 0 && (
                    <div className="tcdn-section">
                      <div className="tcdn-section-header">
                        <div className="tcdn-section-title">Files</div>
                        <div style={{ display:'flex', alignItems:'center', gap:'16px' }}>
                          {sortedImages.length > 0 && <span style={{ fontSize:'12px', color:'#334155' }}>Showing {(filePage-1)*FILES_PER_PAGE+1}–{Math.min(filePage*FILES_PER_PAGE,sortedImages.length)} of {sortedImages.length}</span>}
                          <Pagination current={filePage} total={fileTotalPages} onChange={setFilePage}/>
                        </div>
                      </div>
                      <div className="tcdn-files-grid" style={{ gridTemplateColumns: thumbnailCols[viewMode] }}>
                        {pagedImages.map((image, idx) => (
                          <div key={image._id + '_' + idx} data-id={image._id} className={`tcdn-file-card ${explorerStore.selectedIds.includes(image._id) ? 'selected' : ''}`} onClick={(e) => {
    if (e.ctrlKey || e.metaKey) explorerStore.toggleSelectedId(image._id);
    else if (!e.shiftKey) explorerStore.setSelectedIds([image._id]);
}} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); 
    if (!explorerStore.selectedIds.includes(image._id)) {
        explorerStore.setSelectedIds([image._id]);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, type: "asset", target: image });
}}>
                            <div className="tcdn-file-thumb" style={{ height:`${thumbH[viewMode]}px` }}>
                              {image.type==='video'
                                ? <video src={getInlineAssetUrl(image.cdnUrl, image.updatedAt)} muted onMouseOver={e=>e.target.play()} onMouseOut={e=>{e.target.pause();e.target.currentTime=0}}/>
                                : (image.type==='document' || image.type==='audio' || image.type==='binary' || image.type==='code')
                                  ? <div className="tcdn-doc-thumb"><FileIcon size={48} extension={image.originalName?.split('.').pop()} mimeType={image.mimeType} /></div>
                                  : <img src={getInlineAssetUrl(image.cdnUrl, image.updatedAt)} alt={image.originalName} loading="lazy"/>}
                              {image.type==='video'&&<div className="tcdn-video-badge"><MovieIcon sx={{ fontSize: 10 }} /></div>}
                              <div className="tcdn-thumb-overlay" style={{ gap: '12px' }}>
                                <button className="tcdn-overlay-btn" onClick={(e) => { e.stopPropagation(); openInNewTab(image) }} title="Open in new tab"><OpenInNewIcon sx={{ fontSize: 16 }} /></button>
                                <button className="tcdn-overlay-btn" onClick={(e)=>{ e.stopPropagation(); openAsset(image)}} title="Preview"><VisibilityIcon sx={{ fontSize: 16 }} /></button>
                              </div>
                            </div>
                            {!isViewer && (
                              <div style={{ position:'absolute', top:'8px', right:'8px', zIndex:10 }}>
                                <CtxMenu id={image._id} active={activeCtx} setActive={setActiveCtx}
                                  trigger={
                                    <button className="tcdn-3dot" onClick={(e) => e.stopPropagation()}>
                                      <MoreVertIcon sx={{ fontSize: 14 }} />
                                    </button>
                                  }
                                >
                                  {image.isTrashed ? [
                                      <button key="restore" className="tcdn-ctx-item" onClick={()=>{trashStore.restoreItem(image._id, 'image');setActiveCtx(null)}}><UndoIcon sx={{ fontSize: 13 }} /> Restore</button>,
                                      <button key="pdel" className="tcdn-ctx-item danger" onClick={()=>{trashStore.permanentDelete(image._id, 'image');setActiveCtx(null)}}><DeleteIcon sx={{ fontSize: 13 }} /> Delete Permanently</button>
                                  ] : [
                                      <button key="rep" className="tcdn-ctx-item" onClick={()=>{openReplaceImage(image);setActiveCtx(null)}}><AutorenewIcon sx={{ fontSize: 13 }} /> Replace File</button>,
                                      <button key="ren" className="tcdn-ctx-item" onClick={()=>{openRenameImage(image);setActiveCtx(null)}}><EditIcon sx={{ fontSize: 13 }} /> Rename</button>,
                                      <button key="mov" className="tcdn-ctx-item" onClick={()=>{openMoveImage(image);setActiveCtx(null)}}><FolderIcon sx={{ fontSize: 13 }} /> Move</button>,
                                      <button key="fav" className="tcdn-ctx-item" onClick={()=>{toggleFavourite(image);setActiveCtx(null)}}>
                                        <StarIcon sx={{ fontSize: 13, color: isFavourited(image._id)?'#f59e0b':'#475569' }} /> {isFavourited(image._id)?'Unfavourite':'Favourite'}
                                      </button>,
                                      <div key="div" className="tcdn-ctx-divider"/>,
                                      <button key="del" className="tcdn-ctx-item danger" onClick={()=>{confirmDeleteImage(image);setActiveCtx(null)}}><DeleteIcon sx={{ fontSize: 13 }} /> Delete</button>
                                  ]}
                                </CtxMenu>
                              </div>
                            )}
                            <div className="tcdn-file-info">
                              <div className="tcdn-file-name" title={image.originalName} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {image.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{image.originalName}</span>
                              </div>
                              <div className="tcdn-file-meta">{formatSize(image.size)} · {formatDate(image.createdAt)}</div>
                            <div className="tcdn-file-tags">
                                <span className="tcdn-tag">#{image.type||'file'}</span>
                                {image.mimeType&&<span className="tcdn-tag" style={{maxWidth:'120px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>#{image.mimeType.split('/')[1]||'doc'}</span>}
                              </div>
                              <button className={`tcdn-copy-url ${copiedId===image._id?'copied':''}`} onClick={()=>copyUrl(image)}>
                                {copiedId===image._id?<><CheckIcon sx={{ fontSize: 11 }} /> Copied!</>:<><LinkIcon sx={{ fontSize: 11 }} /> Copy URL</>}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* List view */}
              {isExplorerView && !showExplorerSkeleton && hasExplorerItems && viewMode === 'list' && (
                <div className="tcdn-listview">
                  {sortedFolders.map((folder, idx) => (
                    <div key={folder._id + '_' + idx} className="tcdn-list-item" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }} onDoubleClick={()=>navigateToFolder(folder._id,folder.name)}>
                      <FolderIcon sx={{ fontSize: 20, color: '#2563eb' }} />
                      <span className="tcdn-list-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {folder.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folder.name}</span>
                      </span>
                      <span className="tcdn-list-meta">—</span>
                      <span className="tcdn-list-date">{formatDate(folder.createdAt)}</span>
                      <div className="tcdn-list-actions">
                        {!isViewer && <>
                          {folder.isTrashed ? (
                            <>
                              <button className="tcdn-icon-btn" title="Restore" onClick={(e)=>{e.stopPropagation();trashStore.restoreItem(folder._id, 'folder')}}><UndoIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn danger" title="Delete Permanently" onClick={(e)=>{e.stopPropagation();trashStore.permanentDelete(folder._id, 'folder')}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                            </>
                          ) : (
                            <>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openRenameFolder(folder)}}><EditIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openMoveFolderModal(folder)}}><FolderIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();toggleFavourite(folder)}}><StarIcon sx={{ fontSize: 12, color: isFavourited(folder._id)?'#f59e0b':'currentColor' }} /></button>
                              <button className="tcdn-icon-btn danger" onClick={(e)=>{e.stopPropagation();confirmDeleteFolder(folder)}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                            </>
                          )}
                        </>}
                      </div>
                    </div>
                  ))}
                  {sortedImages.map((image, idx) => (
                    <div key={image._id + '_' + idx} className="tcdn-list-item" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setContextMenu({ x: e.clientX, y: e.clientY, type: "asset", target: image }) }}>
                      <div className="tcdn-list-thumb">{image.type==='video'?<MovieIcon sx={{ fontSize: 14, color: '#5c9eff' }} />:(image.type==='document' || image.type==='audio' || image.type==='binary' || image.type==='code')?<FileIcon size={18} extension={image.originalName?.split('.').pop()} mimeType={image.mimeType} />:<img src={getInlineAssetUrl(image.cdnUrl, image.updatedAt)} alt="" loading="lazy"/>}</div>
                      <span className="tcdn-list-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {image.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{image.originalName}</span>
                      </span>
                      <span className="tcdn-list-meta">{formatSize(image.size)}</span>
                      <span className="tcdn-list-date">{formatDate(image.createdAt)}</span>
                      <div className="tcdn-list-actions">
                        <button className={`tcdn-copy-url ${copiedId===image._id?'copied':''}`} style={{fontSize:'11px'}} onClick={()=>copyUrl(image)}>{copiedId===image._id?<CheckIcon sx={{ fontSize: 10 }} />:<LinkIcon sx={{ fontSize: 10 }} />} URL</button>
                        <button className="tcdn-icon-btn" onClick={()=>openAsset(image)}><VisibilityIcon sx={{ fontSize: 12 }} /></button>
                        {!isViewer&&<>
                          {image.isTrashed ? (
                            <>
                              <button className="tcdn-icon-btn" title="Restore" onClick={(e)=>{e.stopPropagation();trashStore.restoreItem(image._id, 'image')}}><UndoIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn danger" title="Delete Permanently" onClick={(e)=>{e.stopPropagation();trashStore.permanentDelete(image._id, 'image')}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                            </>
                          ) : (
                            <>
                              <button className="tcdn-icon-btn" title="Replace File (keep CDN URL)" onClick={(e)=>{e.stopPropagation();openReplaceImage(image)}}><AutorenewIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openRenameImage(image)}}><EditIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openMoveImage(image)}}><FolderIcon sx={{ fontSize: 12 }} /></button>
                              <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();toggleFavourite(image)}}><StarIcon sx={{ fontSize: 12, color: isFavourited(image._id)?'#f59e0b':'currentColor' }} /></button>
                              <button className="tcdn-icon-btn danger" onClick={(e)=>{e.stopPropagation();confirmDeleteImage(image)}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                            </>
                          )}
                        </>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Details view */}
              {isExplorerView && !showExplorerSkeleton && hasExplorerItems && viewMode === 'details' && (
                <div className="tcdn-table-wrap">
                  <table className="tcdn-table">
                    <thead><tr>
                      <th onClick={()=>setSortBy('name')} className="sortable">Name {sortBy==='name'&&(sortDir==='asc'?'↑':'↓')}</th>
                      <th>Type</th><th onClick={()=>setSortBy('size')} className="sortable">Size {sortBy==='size'&&(sortDir==='asc'?'↑':'↓')}</th>
                      <th onClick={()=>setSortBy('date')} className="sortable">Date {sortBy==='date'&&(sortDir==='asc'?'↑':'↓')}</th>
                      <th>CDN URL</th><th>Actions</th>
                    </tr></thead>
                    <tbody>
                      {sortedFolders.map((folder, idx) => (
                        <tr key={folder._id + '_' + idx} className="tcdn-table-row" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }} onDoubleClick={()=>navigateToFolder(folder._id,folder.name)}>
                          <td>
                            <div className="tcdn-table-name-cell">
                              <FolderIcon sx={{ fontSize: 16, color: '#2563eb' }} /> 
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {folder.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folder.name}</span>
                              </div>
                            </div>
                          </td>
                          <td><span className="tcdn-badge folder">Folder</span></td>
                          <td>—</td><td>{formatDate(folder.createdAt)}</td><td>—</td>
                          <td className="tcdn-table-actions">
                            {!isViewer&&<>
                              {folder.isTrashed ? (
                                <>
                                  <button className="tcdn-icon-btn" title="Restore" onClick={(e)=>{e.stopPropagation();trashStore.restoreItem(folder._id, 'folder')}}><UndoIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn danger" title="Delete Permanently" onClick={(e)=>{e.stopPropagation();trashStore.permanentDelete(folder._id, 'folder')}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                                </>
                              ) : (
                                <>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openRenameFolder(folder)}}><EditIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openMoveFolderModal(folder)}}><FolderIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();toggleFavourite(folder)}}><StarIcon sx={{ fontSize: 12, color: isFavourited(folder._id)?'#f59e0b':'currentColor' }} /></button>
                                  <button className="tcdn-icon-btn danger" onClick={(e)=>{e.stopPropagation();confirmDeleteFolder(folder)}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                                </>
                              )}
                            </>}
                          </td>
                        </tr>
                      ))}
                      {sortedImages.map((image, idx) => (
                        <tr key={image._id + '_' + idx} className="tcdn-table-row" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setContextMenu({ x: e.clientX, y: e.clientY, type: "asset", target: image }) }}>
                          <td>
                            <div className="tcdn-table-name-cell">
                              {image.type==='video'?<MovieIcon sx={{ fontSize: 14, color: '#5c9eff' }} />:(image.type==='document' || image.type==='audio' || image.type==='binary' || image.type==='code')?<FileIcon size={16} extension={image.originalName?.split('.').pop()} mimeType={image.mimeType} />:<div className="tcdn-table-thumb"><img src={getInlineAssetUrl(image.cdnUrl, image.updatedAt)} alt=""/></div>}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {image.isTrashed && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '1px 4px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>TRASH</span>}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{image.originalName}</span>
                              </div>
                            </div>
                          </td>
                          <td><span className={`tcdn-badge ${image.type}`}>{image.mimeType?.split('/')[1]?.toUpperCase()||'FILE'}</span></td>
                          <td>{formatSize(image.size)}</td><td>{formatDate(image.createdAt)}</td>
                          <td><div className="tcdn-table-url"><span className="tcdn-url-truncate">{normalizeAssetUrl(image.cdnUrl)}</span><button className={`tcdn-copy-url ${copiedId===image._id?'copied':''}`} onClick={()=>copyUrl(image)}>{copiedId===image._id?<CheckIcon sx={{ fontSize: 10 }} />:<LinkIcon sx={{ fontSize: 10 }} />} Copy</button></div></td>
                          <td className="tcdn-table-actions">
                            <button className="tcdn-icon-btn" onClick={(e) => { e.stopPropagation(); openInNewTab(image) }} title="Open in new tab"><OpenInNewIcon sx={{ fontSize: 14 }} /></button>
                            <button className="tcdn-icon-btn" onClick={(e)=>{ e.stopPropagation(); openAsset(image)}} title="Preview"><VisibilityIcon sx={{ fontSize: 14 }} /></button>
                            {!isViewer&&<>
                              {image.isTrashed ? (
                                <>
                                  <button className="tcdn-icon-btn" title="Restore" onClick={(e)=>{e.stopPropagation();trashStore.restoreItem(image._id, 'image')}}><UndoIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn danger" title="Delete Permanently" onClick={(e)=>{e.stopPropagation();trashStore.permanentDelete(image._id, 'image')}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                                </>
                              ) : (
                                <>
                                  <button className="tcdn-icon-btn" title="Replace File (keep CDN URL)" onClick={(e)=>{e.stopPropagation();openReplaceImage(image)}}><AutorenewIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openRenameImage(image)}}><EditIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();openMoveImage(image)}}><FolderIcon sx={{ fontSize: 12 }} /></button>
                                  <button className="tcdn-icon-btn" onClick={(e)=>{e.stopPropagation();toggleFavourite(image)}}><StarIcon sx={{ fontSize: 12, color: isFavourited(image._id)?'#f59e0b':'currentColor' }} /></button>
                                  <button className="tcdn-icon-btn danger" onClick={(e)=>{e.stopPropagation();confirmDeleteImage(image)}}><DeleteIcon sx={{ fontSize: 12 }} /></button>
                                </>
                              )}
                            </>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="tcdn-statusbar">
              <span><FolderIcon sx={{ fontSize: 12, color: '#2563eb' }} /> {explorerStore.folders.length} Folders</span>
              <span><DescriptionIcon sx={{ fontSize: 12 }} /> {explorerStore.images.length} Files</span>
              <ClientOnly>
                <span><StorageIcon sx={{ fontSize: 12 }} /> {formatSize(authStore.user?.usedBytes || 0)} used</span>
              </ClientOnly>
            </div>
          </main>
        </div>

        {/* ── MODALS ──────────────────────────────────────────────────────── */}
        {showWorkspaceSettings && <WorkspaceSettingsModal initialTab={workspaceSettingsInitialTab} onClose={() => setShowWorkspaceSettings(false)} />}

        {showNotifications && <NotificationModal onClose={() => setShowNotifications(false)} />}
        {isAdvancedSearchOpen && (
          <AdvancedSearchModal
              isOpen={isAdvancedSearchOpen}
              onClose={() => setIsAdvancedSearchOpen(false)}
              initialValues={{ query: searchQuery, ...advancedFilters }}
              onSearch={({ query, type, location, dateModified, contentQuery }) => {
                setSearchQuery(query);
                setAdvancedFilters({ type, location, dateModified, contentQuery });
                setFolderPage(1);
                setFilePage(1);
              }}
          />
        )}

        {storageModal.isOpen && (
          <div className="tcdn-modal-overlay" onClick={closeStorageRequestModal}>
            <div className="tcdn-modal" onClick={e => e.stopPropagation()}>
              <div className="tcdn-modal-head" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CloudIcon sx={{ fontSize: 18, color: '#2563eb' }} />
                  Request More Storage
                </div>
                <button
                  type="button"
                  className="tcdn-icon-btn"
                  style={{ width: '30px', height: '30px' }}
                  onClick={closeStorageRequestModal}
                  aria-label="Close request more storage modal"
                >
                  <CloseIcon sx={{ fontSize: 16 }} />
                </button>
              </div>
              <div className="tcdn-modal-body">
                <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Current Quota
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: '#1e293b', marginTop: '4px' }}>
                    {formatSize(authStore.user?.quotaBytes)}
                  </div>
                </div>

                <div>
                  <div className="tcdn-modal-sub" style={{ marginBottom: '8px', fontWeight: 600 }}>
                    Additional storage needed
                  </div>
                  <div className="tcdn-modal-input-wrap">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={storageModal.amountMB}
                      onChange={e => setStorageModal(p => ({ ...p, amountMB: e.target.value }))}
                      placeholder="Amount in MB"
                      autoFocus
                      onKeyDown={e => e.key === 'Enter' && handleRequestStorage()}
                    />
                    <span>MB</span>
                  </div>
                </div>

                <div style={{ marginTop: '16px' }}>
                  <div className="tcdn-modal-sub" style={{ marginBottom: '8px', fontWeight: 600 }}>
                    Reason (Optional)
                  </div>
                  <input
                    type="text"
                    className="tcdn-modal-input"
                    value={storageModal.reason}
                    onChange={e => setStorageModal(p => ({ ...p, reason: e.target.value }))}
                    placeholder="Why do you need more storage?"
                    onKeyDown={e => e.key === 'Enter' && handleRequestStorage()}
                  />
                </div>

                <div style={{ marginTop: '16px' }}>
                  <div className="tcdn-modal-sub">
                    Your request will be sent directly to the admin for review.
                  </div>
                </div>
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeStorageRequestModal}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={handleRequestStorage} disabled={isRequestingStorage}>
                  {isRequestingStorage && <AutorenewIcon className="spin" sx={{ fontSize: 14 }} />}
                  Submit Request
                </button>
              </div>
            </div>
          </div>
        )}

        {adminStorageAction.reqId && (
          <div className="tcdn-modal-overlay" onClick={() => setAdminStorageAction({ reqId: null, action: null })}>
            <div className="tcdn-modal" onClick={e => e.stopPropagation()}>
              <div className="tcdn-modal-head" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CloudAlertIcon sx={{ fontSize: 18, color: adminStorageAction.action === 'approve' ? '#16a34a' : '#dc2626' }} />
                  {adminStorageAction.action === 'approve' ? 'Approve Storage Request' : 'Reject Storage Request'}
                </div>
                <button
                  type="button"
                  className="tcdn-icon-btn"
                  style={{ width: '30px', height: '30px' }}
                  onClick={() => setAdminStorageAction({ reqId: null, action: null })}
                  aria-label="Close storage request action modal"
                >
                  <CloseIcon sx={{ fontSize: 16 }} />
                </button>
              </div>
              <div className="tcdn-modal-body">
                {adminStorageAction.action === 'approve' && (
                  <div>
                    <div className="tcdn-modal-sub" style={{ marginBottom: '8px', fontWeight: 600 }}>
                      Approved quota increase
                    </div>
                    <div className="tcdn-modal-input-wrap">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={adminStorageQuota}
                        onChange={e => setAdminStorageQuota(e.target.value)}
                        placeholder="Amount in MB"
                        autoFocus
                      />
                      <span>MB</span>
                    </div>
                  </div>
                )}
                {adminStorageAction.action === 'reject' && (
                  <div className="tcdn-modal-sub">
                    This storage request will be rejected immediately.
                  </div>
                )}
                <div style={{ marginTop: '16px' }}>
                  <div className="tcdn-modal-sub" style={{ marginBottom: '8px', fontWeight: 600 }}>
                    Remarks (Optional)
                  </div>
                  <input
                    type="text"
                    className="tcdn-modal-input"
                    value={adminStorageReason}
                    onChange={e => setAdminStorageReason(e.target.value)}
                    placeholder="Leave a message for the user"
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !adminStorageProcessing) {
                            if (adminStorageAction.action === 'approve' && (!adminStorageQuota || Number(adminStorageQuota) <= 0)) return;
                            handleAdminStorageAction(adminStorageAction.reqId, adminStorageAction.action);
                        }
                    }}
                  />
                </div>
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={() => setAdminStorageAction({ reqId: null, action: null })}>Cancel</button>
                <button
                  className="tcdn-modal-btn primary"
                  onClick={() => handleAdminStorageAction(adminStorageAction.reqId, adminStorageAction.action)}
                  disabled={adminStorageProcessing || (adminStorageAction.action === 'approve' && (!adminStorageQuota || Number(adminStorageQuota) <= 0))}
                  style={{ background: adminStorageAction.action === 'approve' ? '#16a34a' : '#dc2626' }}
                >
                  {adminStorageProcessing && <AutorenewIcon className="spin" sx={{ fontSize: 14 }} />}
                  {adminStorageAction.action === 'approve' ? 'Approve Request' : 'Reject Request'}
                </button>
              </div>
            </div>
          </div>
        )}

        {modal.newFolder && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><CreateNewFolderIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> New Folder</div>
              <div className="tcdn-modal-body">
                <input value={modal.folderName} onChange={e=>setModal(p=>({...p,folderName:e.target.value}))} className="tcdn-modal-input" placeholder="Folder name" autoFocus onKeyDown={e=>e.key==='Enter'&&submitNewFolder()}/>
                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitNewFolder} disabled={modal.loading}>{modal.loading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Create</button>
              </div>
            </div>
          </div>
        )}

        {modal.renameFolder && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><EditIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Rename Folder</div>
              <div className="tcdn-modal-body">
                <input value={modal.folderName} onChange={e=>setModal(p=>({...p,folderName:e.target.value}))} className="tcdn-modal-input" autoFocus onKeyDown={e=>e.key==='Enter'&&submitRenameFolder()}/>
                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitRenameFolder} disabled={modal.loading}>{modal.loading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Rename</button>
              </div>
            </div>
          </div>
        )}

        {modal.moveFolder && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><FolderIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Move Folder</div>
              <div className="tcdn-modal-body">
                <p className="tcdn-modal-sub">Destination for <strong style={{color:'#1e293b'}}>{modal.targetItem?.name}</strong>:</p>
                <div className="tcdn-folder-list">
                  <button className={`tcdn-folder-option ${modal.targetFolderId===null?'active':''}`} onClick={()=>setModal(p=>({...p,targetFolderId:null}))}><StorageIcon sx={{ fontSize: 14 }} /> Root</button>
                  {explorerStore.allFolders.filter(f=>f._id!==modal.targetItem?._id).map(f=>(
                    <button key={f._id} className={`tcdn-folder-option ${modal.targetFolderId===f._id?'active':''}`} onClick={()=>setModal(p=>({...p,targetFolderId:f._id}))}><FolderIcon sx={{ fontSize: 14 }} /> {f.name}</button>
                  ))}
                </div>
                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitMoveFolder} disabled={modal.loading || (modal.targetItem?.parentId || null) === modal.targetFolderId}>{modal.loading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Move Here</button>
              </div>
            </div>
          </div>
        )}

        {modal.renameImage && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><EditIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Rename File</div>
              <div className="tcdn-modal-body">
                <div className="tcdn-modal-input-wrap">
                  <input value={modal.imageName} onChange={e=>setModal(p=>({...p,imageName:e.target.value}))} autoFocus onKeyDown={e=>e.key==='Enter'&&submitRenameImage()}/>
                  {modal.imageExt && <span>{modal.imageExt}</span>}
                </div>
                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitRenameImage} disabled={modal.loading}>{modal.loading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Rename</button>
              </div>
            </div>
          </div>
        )}

        {modal.replaceImage && modal.targetItem && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" style={{width:'480px',maxWidth:'94vw'}} onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head" style={{justifyContent:'space-between'}}>
                <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                  <AutorenewIcon sx={{ fontSize: 18, color: '#2563eb' }} /> Replace File
                </div>
                <button type="button" className="tcdn-icon-btn" onClick={closeModals} aria-label="Close replace file modal"><CloseIcon sx={{ fontSize: 16 }} /></button>
              </div>
              <div className="tcdn-modal-body" style={{gap:'14px'}}>
                <div style={{background:'#f0f6ff',border:'1px solid #bfdbfe',borderRadius:'10px',padding:'12px',display:'grid',gap:'6px'}}>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'8px'}}>
                    <span style={{fontSize:'11px',fontWeight:700,color:'#1d4ed8',textTransform:'uppercase',letterSpacing:'0.4px'}}>Constant CDN URL</span>
                    <button type="button" className="tcdn-modal-btn ghost" style={{padding:'3px 10px',fontSize:'11px'}} onClick={()=>copyUrl(modal.targetItem)}>
                      <ContentCopyIcon sx={{ fontSize: 11 }} /> Copy URL
                    </button>
                  </div>
                  <div style={{fontSize:'11.5px',fontFamily:'monospace',color:'#1e293b',wordBreak:'break-all'}}>
                    {normalizeAssetUrl(modal.targetItem.cdnUrl)}
                  </div>
                  <div style={{fontSize:'11.5px',color:'#475569'}}>
                    Current: <strong>{modal.targetItem.originalName}</strong> ({formatSize(modal.targetItem.size)}) — this URL will stay unchanged.
                  </div>
                </div>

                <label
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
                  onDrop={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const file = e.dataTransfer?.files?.[0]
                    if (file && !modal.loading) setModal(p => ({ ...p, replaceFile: file, error: '' }))
                  }}
                  style={{
                    border:'2px dashed #93c5fd',
                    borderRadius:'12px',
                    padding:'20px 16px',
                    textAlign:'center',
                    background: modal.replaceFile ? '#f0fdf4' : '#f8faff',
                    borderColor: modal.replaceFile ? '#86efac' : '#93c5fd',
                    cursor: modal.loading ? 'not-allowed' : 'pointer',
                    display:'flex',
                    flexDirection:'column',
                    alignItems:'center',
                    gap:'6px',
                    transition:'all 0.15s'
                  }}
                >
                  <input
                    type="file"
                    style={{display:'none'}}
                    disabled={modal.loading}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      setModal(p => ({ ...p, replaceFile: file, error: '' }))
                    }}
                  />
                  <UploadIcon sx={{ fontSize: 28, color: modal.replaceFile ? '#16a34a' : '#2563eb' }} />
                  {modal.replaceFile ? (
                    <>
                      <span style={{fontSize:'13.5px',fontWeight:700,color:'#166534'}}>{modal.replaceFile.name}</span>
                      <span style={{fontSize:'12px',color:'#475569'}}>
                        {formatSize(modal.replaceFile.size)}
                        {(() => {
                          const delta = modal.replaceFile.size - (modal.targetItem.size || 0)
                          if (delta === 0) return ' (same size)'
                          return delta > 0 ? ` (+${formatSize(delta)})` : ` (-${formatSize(Math.abs(delta))})`
                        })()}
                      </span>
                    </>
                  ) : (
                    <>
                      <span style={{fontSize:'13.5px',fontWeight:700,color:'#1e293b'}}>Click to select replacement file</span>
                      <span style={{fontSize:'12px',color:'#64748b'}}>Max 100 MB · Any supported image, video, audio, document, code, or binary</span>
                    </>
                  )}
                </label>

                <div>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'6px'}}>
                    <span style={{fontSize:'12px',fontWeight:700,color:'#334155'}}>Display file name</span>
                    {modal.replaceFile && modal.replaceFile.name !== modal.imageName && (
                      <button
                        type="button"
                        onClick={() => setModal(p => ({ ...p, imageName: p.replaceFile.name }))}
                        style={{background:'none',border:'none',color:'#2563eb',fontSize:'11.5px',fontWeight:600,cursor:'pointer',padding:0}}
                      >
                        Use &ldquo;{modal.replaceFile.name}&rdquo;
                      </button>
                    )}
                  </div>
                  <input
                    className="tcdn-modal-input"
                    value={modal.imageName}
                    onChange={e=>setModal(p=>({...p,imageName:e.target.value}))}
                    placeholder="File name"
                    disabled={modal.loading}
                  />
                </div>

                {modal.loading && (
                  <div style={{display:'grid',gap:'6px'}}>
                    <div style={{display:'flex',justifyContent:'space-between',fontSize:'12px',color:'#2563eb',fontWeight:600}}>
                      <span>Uploading replacement...</span>
                      <span>{modal.replaceProgress}%</span>
                    </div>
                    <div className="tcdn-upload-track" style={{maxWidth:'100%',height:'6px'}}>
                      <div className="tcdn-upload-fill" style={{width:`${modal.replaceProgress}%`}}/>
                    </div>
                  </div>
                )}

                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals} disabled={modal.loading}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitReplaceImage} disabled={modal.loading || !modal.replaceFile}>
                  {modal.loading&&<AutorenewIcon className="spin" sx={{ fontSize: 13 }} />} Update Asset
                </button>
              </div>
            </div>
          </div>
        )}

        {modal.moveImage && (
          <div className="tcdn-modal-overlay" onClick={closeModals}>
            <div className="tcdn-modal" onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><FolderIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> Move File</div>
              <div className="tcdn-modal-body">
                <p className="tcdn-modal-sub">Select destination:</p>
                <div className="tcdn-folder-list">
                  <button className={`tcdn-folder-option ${modal.targetFolderId===null?'active':''}`} onClick={()=>setModal(p=>({...p,targetFolderId:null}))}><StorageIcon sx={{ fontSize: 14 }} /> Root</button>
                  {explorerStore.allFolders.map(f=>(
                    <button key={f._id} className={`tcdn-folder-option ${modal.targetFolderId===f._id?'active':''}`} onClick={()=>setModal(p=>({...p,targetFolderId:f._id}))}><FolderIcon sx={{ fontSize: 14 }} /> {f.name}</button>
                  ))}
                </div>
                {modal.error&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {modal.error}</p>}
              </div>
              <div className="tcdn-modal-foot">
                <button className="tcdn-modal-btn ghost" onClick={closeModals}>Cancel</button>
                <button className="tcdn-modal-btn primary" onClick={submitMoveImage} disabled={modal.loading || (modal.targetItem?.folderId || null) === modal.targetFolderId}>{modal.loading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Move Here</button>
              </div>
            </div>
          </div>
        )}

        {showApiTokens && (
          <div className="tcdn-modal-overlay" onClick={()=>setShowApiTokens(false)}>
            <div className="tcdn-modal" style={{width:'760px',maxWidth:'94vw',maxHeight:'calc(100vh - 32px)',display:'flex',flexDirection:'column'}} onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head"><VpnKeyIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> API Tokens</div>
              <div className="tcdn-modal-body" style={{overflowY:'auto',minHeight:0,display:'grid',gap:'14px'}}>
                <div style={{display:'flex',gap:'8px'}}>
                  <input value={apiTokenName} onChange={e=>setApiTokenName(e.target.value)} className="tcdn-modal-input" placeholder="Token name"/>
                  <button className="tcdn-modal-btn primary" onClick={generateApiToken} disabled={apiTokenLoading}>{apiTokenLoading&&<AutorenewIcon sx={{ fontSize: 13 }} />} Generate</button>
                </div>
                {newApiToken&&<div style={{border:'1px solid #bbf7d0',background:'#f0fdf4',borderRadius:'8px',padding:'12px',display:'grid',gap:'10px'}}>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#16a34a'}}>Copy this token — it won't be shown again.</div>
                  <div style={{display:'flex',gap:'8px'}}><input className="tcdn-modal-input" value={newApiToken} readOnly/><button className="tcdn-modal-btn ghost" onClick={()=>copyText(newApiToken,'Token copied')}><ContentCopyIcon sx={{ fontSize: 13 }} /> Copy</button></div>
                </div>}
                <div style={{display:'grid',gap:'10px'}}>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
                    <div><div style={{fontSize:'11px',fontWeight:700,color:'#334155',marginBottom:'5px'}}>Folder path</div><input className="tcdn-modal-input" value={currentCurlPath} readOnly/></div>
                    <div><div style={{fontSize:'11px',fontWeight:700,color:'#334155',marginBottom:'5px'}}>File name</div><input className="tcdn-modal-input" value={apiCommandFileName} onChange={e=>setApiCommandFileName(e.target.value)} placeholder="file.png"/></div>
                  </div>
                  {[['Upload file',curlExamples.upload],['Replace file (keep URL)',curlExamples.replace],['List folder',curlExamples.list],['View file info',curlExamples.view],['Rename file',curlExamples.rename],['Delete file',curlExamples.delete]].map(([label,cmd])=>(
                    <div key={label}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'6px'}}><span style={{fontSize:'12px',fontWeight:700,color:'#2563eb'}}>{label}</span><button className="tcdn-modal-btn ghost" style={{padding:'4px 10px'}} onClick={()=>copyText(cmd,`${label} copied`)}><ContentCopyIcon sx={{ fontSize: 12 }} /> Copy</button></div>
                      <pre style={{margin:0,padding:'12px',borderRadius:'8px',background:'#f1f5f9',color:'#1e293b',overflowX:'auto',fontSize:'11px',lineHeight:1.5,border:'1px solid #e2e8f0',fontFamily:'monospace'}}>{cmd}</pre>
                    </div>
                  ))}
                </div>
                <div>
                  <div style={{fontSize:'12px',fontWeight:700,color:'#334155',marginBottom:'8px'}}>Active tokens</div>
                  {apiTokenError&&<p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {apiTokenError}</p>}
                  {apiTokenLoading&&!apiTokens.length?(
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                      <div className="tcdn-skeleton skeleton-list" style={{ height: '36px' }} />
                      <div className="tcdn-skeleton skeleton-list" style={{ height: '36px' }} />
                    </div>
                  ):apiTokens.length===0?<span style={{fontSize:'12px',color:'#334155'}}>No API tokens yet.</span>:<div style={{display:'grid',gap:'6px'}}>
                    {apiTokens.map(token=>(
                      <div key={token._id} style={{display:'flex',alignItems:'center',gap:'10px',background:'#f8faff',borderRadius:'8px',padding:'10px 14px',border:'1px solid #e2e8f0'}}>
                        <VpnKeyIcon sx={{ fontSize: 14, color: '#5c9eff' }} />
                        <span style={{flex:1,fontSize:'13px',color:'#1e293b'}}>{token.name}<span style={{display:'block',fontSize:'11px',color:'#334155'}}>{token.tokenPrefix} · Created {formatDate(token.createdAt)}{token.lastUsedAt?` · Last used ${formatDate(token.lastUsedAt)}`:''}</span></span>
                        <button className="tcdn-icon-btn danger" onClick={()=>revokeApiToken(token._id)}><DeleteIcon sx={{ fontSize: 13 }} /></button>
                      </div>
                    ))}
                  </div>}
                </div>
              </div>
              <div className="tcdn-modal-foot"><button className="tcdn-modal-btn primary" onClick={()=>setShowApiTokens(false)}>Done</button></div>
            </div>
          </div>
        )}

        {modal.viewer?.isOpen && (
          <div className="tcdn-modal-overlay" style={{backdropFilter:'blur(6px)'}} onClick={closeModals}>
            <div className="tcdn-modal" style={{width:'92%',maxWidth:'1100px',height:modal.viewer.type==='binary'?'auto':'88vh',maxHeight:'90vh',display:'flex',flexDirection:'column'}} onClick={e=>e.stopPropagation()}>
              <div className="tcdn-modal-head" style={{justifyContent:'space-between'}}>
                <div style={{display:'flex',alignItems:'center',gap:'8px',overflow:'hidden'}}>
                  <FileIcon size={18} mimeType={modal.viewer.mimeType} extension={modal.viewer.extension} />
                  <span style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',fontSize:'14px'}}>{modal.viewer.title}</span>
                  {modal.viewer.type === 'code' && (
                    <span style={{background:'#2563eb',color:'#fff',padding:'2px 8px',borderRadius:'4px',fontSize:'11px',textTransform:'uppercase',marginLeft:'8px'}}>{modal.viewer.extension}</span>
                  )}
                </div>
                <div style={{display:'flex',gap:'10px',flexShrink:0}}>
                  {!isViewer && modal.viewer.assetObj && !modal.viewer.assetObj.isTrashed && (
                    <button className="tcdn-icon-btn" style={{color: '#2563eb', background: '#f0f6ff'}} onClick={() => openReplaceImage(modal.viewer.assetObj)} title="Replace File (keep CDN URL)">
                      <AutorenewIcon sx={{ fontSize: 18 }} />
                    </button>
                  )}
                  {modal.viewer.downloadUrl&&<button className="tcdn-icon-btn" style={{color: '#2563eb', background: '#f0f6ff'}} onClick={() => {
                    let link = modal.viewer.downloadUrl.replace('/api/download/', '/cdn/');
                    if (modal.viewer.type === 'code') link = link.replace('/cdn/', '/view/');
                    else if (modal.viewer.assetId && ['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip','application/x-zip-compressed'].includes(modal.viewer.mimeType)) link = `${window.location.origin}/view/${modal.viewer.assetId}`;
                    copyText(link, 'URL Copied!');
                  }} title="Copy URL"><LinkIcon sx={{ fontSize: 18 }} /></button>}
                  {modal.viewer.downloadUrl&&<a href={modal.viewer.downloadUrl} download className="tcdn-icon-btn" style={{textDecoration:'none', color: '#2563eb', background: '#f0f6ff'}} title="Download"><FileDownloadIcon sx={{ fontSize: 18 }} /></a>}
                  <button className="tcdn-icon-btn" onClick={closeModals}><CloseIcon sx={{ fontSize: 16 }} /></button>
                </div>
              </div>
              <div style={{flex:1,overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center',background:'#f0f5ff'}}>
                {modal.viewer.type==='image'&&<img src={modal.viewer.url} alt={modal.viewer.title} style={{maxWidth:'100%',maxHeight:'100%',objectFit:'contain'}}/>}
                {modal.viewer.type==='video'&&<video src={modal.viewer.url} controls autoPlay style={{width:'100%',height:'100%'}}/>}
                {modal.viewer.type==='audio'&&<audio src={modal.viewer.url} controls autoPlay style={{width:'100%',marginTop:'20px'}}/>}
                {(modal.viewer.type==='pdf'||modal.viewer.type==='office')&&<PDFViewer fileUrl={modal.viewer.url} />}
                {modal.viewer.type==='text'&&<pre style={{margin:0,padding:'24px',color:'#1e293b',overflow:'auto',width:'100%',height:'100%',fontSize:'13px',fontFamily:'monospace',alignSelf:'flex-start',background:'#f8faff'}}>{modal.viewer.content}</pre>}
                {modal.viewer.type==='code'&&(
                  <div style={{width:'100%',height:'100%',overflow:'auto',background:'#0f1829',display:'flex',flexDirection:'column'}}>
                    <pre style={{margin:0,padding:'20px 24px',color:'#e2e8f0',overflow:'auto',flex:1,fontSize:'13px',fontFamily:'"JetBrains Mono","Fira Code",monospace',lineHeight:1.7,tabSize:2,whiteSpace:'pre'}}>{modal.viewer.content}</pre>
                  </div>
                )}
                {modal.viewer.type==='binary'&&(
                  <div style={{textAlign:'center',color:'#334155',padding:'40px 20px'}}>
                    <div style={{width:'96px',height:'96px',margin:'0 auto 20px',background:'#f0f5ff',borderRadius:'20px',display:'flex',alignItems:'center',justifyContent:'center'}}>
                      <FileIcon size={56} extension={modal.viewer.extension} mimeType={modal.viewer.mimeType} />
                    </div>
                    <div style={{fontWeight:700,fontSize:'18px',color:'#1e293b',marginBottom:'8px'}}>{modal.viewer.title}</div>
                    <div style={{fontSize:'13px',color:'#475569',marginBottom:'28px'}}>This file type cannot be previewed in the browser.</div>
                    <a href={modal.viewer.downloadUrl} download style={{display:'inline-flex',alignItems:'center',gap:'8px',padding:'12px 28px',background:'#2563eb',color:'#fff',borderRadius:'10px',textDecoration:'none',fontWeight:700,fontSize:'14px'}}>
                      <FileDownloadIcon sx={{ fontSize: 18 }} /> Download
                    </a>
                  </div>
                )}
                {modal.viewer.type==='html-doc'&&<iframe srcDoc={modal.viewer.content} style={{width:'100%',height:'100%',border:'none',background:'#fff'}} title={modal.viewer.title} sandbox="allow-scripts"/>}
                {modal.viewer.type==='converting'&&<div style={{textAlign:'center',color:'#334155'}}><AutorenewIcon className="spin" sx={{ fontSize: 48, color:'#2563eb' }} /></div>}
                {modal.viewer.type==='error'&&<div style={{textAlign:'center',color:'#f87171'}}><ErrorIcon sx={{ fontSize: 48 }} /><div style={{marginTop:'12px',fontWeight:600}}>Preview unavailable</div><div style={{fontSize:'13px',marginTop:'8px',opacity:0.8}}>{modal.viewer.content}</div><a href={modal.viewer.downloadUrl} download className="tcdn-modal-btn primary" style={{marginTop:'16px',textDecoration:'none',display:'inline-flex'}}>Download instead</a></div>}
                {modal.viewer.type==='zip'&&modal.viewer.zipData&&(
                  <div style={{width:'100%',height:'100%',overflow:'auto',background:'#f8faff',textAlign:'left'}}>
                    <div style={{padding:'12px 20px',background:'#0f1829',borderBottom:'1px solid #1e2d4a',fontSize:'12px',color:'#475569'}}>
                      <strong style={{color:'#e2e8f0'}}>Contents of {modal.viewer.zipData.filename}</strong> · {modal.viewer.zipData.totalEntries} items, {formatSize(modal.viewer.zipData.totalSize)}
                    </div>
                    {modal.viewer.zipData.entries.map((entry,idx)=>(
                      <div key={idx} style={{display:'flex',alignItems:'center',gap:'10px',padding:'8px 20px',borderBottom:'1px solid #e8eef6',fontSize:'13px',color:entry.isDirectory?'#2563eb':'#1e293b'}}>
                        {entry.isDirectory?<FolderIcon sx={{ fontSize: 15, color: '#2563eb' }} />:<FileIcon size={15} extension={entry.name?.split('.').pop()} />}
                        <span style={{flex:1,fontFamily:'monospace',fontSize:'12px'}}>{entry.name}</span>
                        {!entry.isDirectory&&<span style={{fontSize:'11px',color:'#334155'}}>{formatSize(entry.size)}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {contextMenu && createPortal(
          <div 
            className="tcdn-ctx-menu" 
            style={{ 
              position: 'fixed', left: contextMenu.x, top: contextMenu.y, zIndex: 99999, 
              background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', 
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)', minWidth: '160px', padding: '4px' 
            }}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {contextMenu.type === 'asset' && (() => {
              const selectedItems = getContextAssetItems(contextMenu.target)
              const selectedCount = selectedItems.length
              return (
                <>
                  {!isViewer && selectedCount === 1 && !selectedItems[0]?.isTrashed && (
                    <button className="tcdn-ctx-item" onClick={() => {
                      const item = selectedItems[0]
                      setContextMenu(null)
                      openReplaceImage(item)
                    }}>
                      <AutorenewIcon sx={{ fontSize: 13 }} /> Replace File
                    </button>
                  )}
                  <button className="tcdn-ctx-item" onClick={() => {
                    clipboardStore.setClipboard('copy', 'asset', selectedItems)
                    setContextMenu(null)
                    toast.success(selectedCount > 1 ? `Copied ${selectedCount} items to clipboard` : 'Copied to clipboard')
                  }}>
                    <ContentCopyIcon sx={{ fontSize: 13 }} /> {selectedCount > 1 ? `Copy ${selectedCount} Items` : 'Copy'}
                  </button>
                  <button className="tcdn-ctx-item" onClick={() => {
                    clipboardStore.setClipboard('cut', 'asset', selectedItems)
                    setContextMenu(null)
                    toast.success(selectedCount > 1 ? `Cut ${selectedCount} items to clipboard` : 'Cut to clipboard')
                  }}>
                    <ContentCutIcon sx={{ fontSize: 13 }} /> {selectedCount > 1 ? `Cut ${selectedCount} Items` : 'Cut'}
                  </button>
                  <button className="tcdn-ctx-item danger" onClick={() => {
                    setContextMenu(null)
                    deleteContextAssets(selectedItems)
                  }}>
                    <DeleteIcon sx={{ fontSize: 13 }} /> {selectedCount > 1 ? `Delete ${selectedCount} Items` : 'Delete'}
                  </button>
                </>
              );
            })()}
            
            {contextMenu.type === 'empty' && (
              <button 
                className="tcdn-ctx-item" 
                disabled={!clipboardStore.clipboard || !['copy', 'cut'].includes(clipboardStore.clipboard.action)}
                onClick={() => {
                  setContextMenu(null)
                  handlePaste()
                }}
                style={{ opacity: (!clipboardStore.clipboard || !['copy', 'cut'].includes(clipboardStore.clipboard.action)) ? 0.5 : 1, cursor: (!clipboardStore.clipboard || !['copy', 'cut'].includes(clipboardStore.clipboard.action)) ? 'not-allowed' : 'pointer' }}
              >
                <FolderIcon sx={{ fontSize: 13 }} /> Paste
              </button>
            )}
          </div>,
          document.body
        )}
      </div>

      {selectionBox && (
        <div className="tcdn-selection-box" style={{
          left: Math.min(selectionBox.startX, selectionBox.currentX),
          top: Math.min(selectionBox.startY, selectionBox.currentY),
          width: Math.abs(selectionBox.startX - selectionBox.currentX),
          height: Math.abs(selectionBox.startY - selectionBox.currentY)
        }} />
      )}
    </>
  )
}

// ─── CSS ─────────────────────────────────────────────────────────────────────
// CSS has been extracted to dashboard.css for better performance.

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="tcdn-loading">Loading...</div>}>
      <DashboardView />
    </Suspense>
  )
}
