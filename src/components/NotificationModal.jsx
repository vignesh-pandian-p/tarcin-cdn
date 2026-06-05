import React, { useState, useMemo } from 'react'
import Link from 'next/link'

import { useNotificationStore } from '../stores/useNotificationStore'

import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import CheckIcon from '@mui/icons-material/Check';
import NotificationsIcon from '@mui/icons-material/Notifications';
import CreateNewFolderIcon from '@mui/icons-material/CreateNewFolder';
import PersonIcon from '@mui/icons-material/Person';
import GroupIcon from '@mui/icons-material/Group';
import DeleteIcon from '@mui/icons-material/Delete';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import EditIcon from '@mui/icons-material/Edit';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';
import FolderDeleteIcon from '@mui/icons-material/DeleteForever'; // No exact FolderDelete in standard, DeleteForever is good
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
function timeAgo(dateString) {
  const date = new Date(dateString)
  const now = new Date()
  const diffInMs = now - date
  const diffInMins = Math.floor(diffInMs / 60000)
  if (diffInMins < 1) return 'Just now'
  if (diffInMins < 60) return `${diffInMins} mins ago`
  const diffInHours = Math.floor(diffInMins / 60)
  if (diffInHours < 24) return `${diffInHours} hrs ago`
  const diffInDays = Math.floor(diffInHours / 24)
  return `${diffInDays} days ago`
}

function formatDate(dateString) {
  const d = new Date(dateString)
  const isToday = new Date().toDateString() === d.toDateString()
  const isYesterday = new Date(Date.now() - 86400000).toDateString() === d.toDateString()
  
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (isToday) return `Today, ${time}`
  if (isYesterday) return `Yesterday, ${time}`
  return `${d.toLocaleDateString()} ${time}`
}

function getGroup(dateString) {
  const d = new Date(dateString)
  const isToday = new Date().toDateString() === d.toDateString()
  const isYesterday = new Date(Date.now() - 86400000).toDateString() === d.toDateString()
  if (isToday) return 'Today'
  if (isYesterday) return 'Yesterday'
  return 'Older'
}


const TYPE_CONFIG = {
  'WORKSPACE_CREATED': { icon: CreateNewFolderIcon, color: '#f59e0b', bg: '#fef3c7' },
  'WORKSPACE_RENAMED': { icon: EditIcon, color: '#2563eb', bg: '#f0f6ff' },
  'WORKSPACE_DELETED': { icon: FolderDeleteIcon, color: '#dc2626', bg: '#fef2f2' },
  'MEMBER_ADDED': { icon: PersonAddIcon, color: '#16a34a', bg: '#dcfce7' },
  'MEMBER_REMOVED': { icon: PersonRemoveIcon, color: '#dc2626', bg: '#fef2f2' },
  'ROLE_UPDATED': { icon: GroupIcon, color: '#2563eb', bg: '#f0f6ff' },
  'STORAGE_REQUEST_SUBMITTED': { icon: CloudUploadIcon, color: '#2563eb', bg: '#dbeafe' },
  'STORAGE_APPROVED': { icon: CheckCircleIcon, color: '#16a34a', bg: '#dcfce7' },
  'STORAGE_REJECTED': { icon: CancelIcon, color: '#dc2626', bg: '#fee2e2' },
  'SYSTEM': { icon: NotificationsIcon, color: '#7c3aed', bg: '#ede9fe' }
}

export default function NotificationModal({ onClose }) {
  const { notifications, markAsRead, markAllAsRead, deleteNotification } = useNotificationStore()
  const [tab, setTab] = useState('Unread')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const selectedNotification = useMemo(() => 
    notifications.find(n => n._id === selectedId),
    [notifications, selectedId]
  )

  const filtered = useMemo(() => {
    let res = notifications
    if (tab === 'Unread') res = res.filter(n => !n.read)
    if (tab === 'Read') res = res.filter(n => n.read)
    if (search) res = res.filter(n => n.title.toLowerCase().includes(search.toLowerCase()) || n.message.toLowerCase().includes(search.toLowerCase()))
    return res
  }, [notifications, tab, search])

  const grouped = useMemo(() => {
    const groups = { Today: [], Yesterday: [], Older: [] }
    filtered.forEach(n => {
      groups[getGroup(n.createdAt)].push(n)
    })
    return groups
  }, [filtered])

  const handleSelect = (n) => {
    setSelectedId(n._id)
  }

  const handleDelete = (e, id) => {
    e.stopPropagation()
    deleteNotification(id)
    if (selectedId === id) setSelectedId(null)
  }

  return (
    <>
      <style>{`
        @keyframes notif-pop {
          from { opacity: 0; transform: scale(0.95) translateY(-10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
      <div 
        className="tcdn-modal-overlay" 
        onClick={onClose} 
        style={{ position: 'fixed', inset: 0, zIndex: 99999 }}
      >
        <div 
          className="tcdn-notif-container"
          onClick={e => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: '70px',
            right: '24px',
            display: 'flex',
            background: '#f8fafc',
            borderRadius: '16px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
            overflow: 'hidden',
            width: selectedNotification ? '900px' : '500px',
            height: '80vh',
            maxHeight: '650px',
            transformOrigin: 'top right',
            animation: 'notif-pop 0.2s cubic-bezier(0.4, 0, 0.2, 1) forwards',
            transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
          }}
        >
          {/* LEFT PANEL */}
          <div style={{ width: '500px', flexShrink: 0, display: 'flex', flexDirection: 'column', background: '#ffffff', borderRight: selectedNotification ? '1px solid #e2e8f0' : 'none' }}>
          
          <div style={{ padding: '24px 24px 16px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>Notifications</h2>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>Stay updated with all activities in your workspaces.</p>
            </div>
            {!selectedNotification && (
              <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                <CloseIcon sx={{ fontSize: 18 }} />
              </button>
            )}
          </div>

          <div style={{ padding: '0 24px 16px' }}>
            <div style={{ position: 'relative' }}>
              <SearchIcon sx={{ fontSize: 16, color: '#94a3b8',  position: 'absolute', left: '12px', top: '10px'  }} />
              <input 
                type="text" 
                placeholder="Search notifications..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ width: '100%', padding: '9px 12px 9px 36px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '13.5px', color: '#1e293b', outline: 'none' }}
              />
            </div>
          </div>

          <div style={{ padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', gap: '20px' }}>
              {['All', 'Unread', 'Read'].map(t => (
                <div 
                  key={t}
                  onClick={() => setTab(t)}
                  style={{ 
                    padding: '12px 0', 
                    fontSize: '13.5px', 
                    fontWeight: 600, 
                    color: tab === t ? '#2563eb' : '#64748b',
                    borderBottom: tab === t ? '2px solid #2563eb' : '2px solid transparent',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '6px'
                  }}
                >
                  {t} 
                  <span style={{ 
                    background: tab === t ? '#f0f6ff' : '#f1f5f9', 
                    color: tab === t ? '#2563eb' : '#94a3b8', 
                    padding: '2px 6px', borderRadius: '10px', fontSize: '11px', fontWeight: 700 
                  }}>
                    {t === 'All' ? notifications.length : t === 'Unread' ? notifications.filter(n=>!n.read).length : notifications.filter(n=>n.read).length}
                  </span>
                </div>
              ))}
            </div>
            {tab === 'Unread' && notifications.some(n => !n.read) && (
              <button 
                onClick={markAllAsRead}
                style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
              >
                <CheckIcon sx={{ fontSize: 14 }} /> Mark all as read
              </button>
            )}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
            {['Today', 'Yesterday', 'Older'].map(group => {
              if (grouped[group].length === 0) return null
              return (
                <div key={group} style={{ marginBottom: '24px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>{group}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {grouped[group].map(n => {
                      const cfg = TYPE_CONFIG[n.type] || { icon: NotificationsIcon, color: '#64748b', bg: '#f1f5f9' }
                      const Icon = cfg.icon;
                      return (
                        <div 
                          key={n._id}
                          onClick={() => handleSelect(n)}
                          style={{
                            display: 'flex', gap: '12px', padding: '14px', borderRadius: '12px',
                            background: selectedId === n._id ? '#f8faff' : n.read ? '#ffffff' : '#fcfcfc',
                            border: selectedId === n._id ? '1px solid #bfd9ff' : '1px solid #e2e8f0',
                            cursor: 'pointer', transition: 'all 0.15s',
                            boxShadow: selectedId === n._id ? '0 4px 12px rgba(37,99,235,0.05)' : 'none'
                          }}
                        >
                          <div style={{ position: 'relative', flexShrink: 0 }}>
                            {!n.read && <div style={{ position: 'absolute', top: -2, left: -2, width: 8, height: 8, borderRadius: '50%', background: '#2563eb' }} />}
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Icon sx={{ fontSize: 18, color: cfg.color }} />
                            </div>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>{n.title}</span>
                                <span style={{ fontSize: '10px', fontWeight: 600, background: '#e0e7ff', color: '#4338ca', padding: '2px 6px', borderRadius: '4px' }}>Workspace</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '8px' }}>
                                <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                  {timeAgo(n.createdAt)}
                                </span>
                                {!n.read && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      markAsRead(n._id)
                                    }}
                                    title="Mark as read"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      cursor: 'pointer',
                                      color: '#2563eb',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '2px',
                                      borderRadius: '4px',
                                      transition: 'background 0.15s'
                                    }}
                                  >
                                    <CheckIcon sx={{ fontSize: 14 }} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: '1.4', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                              {n.message}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
                <NotificationsIcon sx={{ fontSize: 32,  margin: '0 auto 12px', opacity: 0.5  }} />
                <div style={{ fontSize: '14px', fontWeight: 600 }}>No notifications</div>
                <div style={{ fontSize: '13px' }}>{"You're all caught up!"}</div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL - DETAILS (Only visible if expanded) */}
        <div style={{ width: '400px', flexShrink: 0, padding: '24px', display: 'flex', flexDirection: 'column' }}>
          {selectedNotification ? (() => {
            const n = selectedNotification
            const cfg = TYPE_CONFIG[n.type] || { icon: NotificationsIcon, color: '#64748b', bg: '#f1f5f9' }
            const Icon = cfg.icon;
            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon sx={{ fontSize: 18, color: cfg.color }} />
                    </div>
                    <div>
                      <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{n.title}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                        {!n.read && <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>Unread</span>}
                        <span style={{ color: '#64748b' }}> {formatDate(n.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => setSelectedId(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}>
                    <CloseIcon sx={{ fontSize: 18 }} />
                  </button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '8px' }}>What happened?</div>
                    <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: '1.6' }}>{n.message}</p>
                  </div>

                  <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                    {n.metadata?.workspaceName && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', width: '120px', flexShrink: 0 }}><CreateNewFolderIcon sx={{ fontSize: 14 }} /> Workspace</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.workspaceName}</div>
                      </div>
                    )}
                    {n.metadata?.user && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', width: '120px', flexShrink: 0 }}><PersonIcon sx={{ fontSize: 14 }} /> User</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.user}</div>
                      </div>
                    )}
                    {n.metadata?.addedBy && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', width: '120px', flexShrink: 0 }}><GroupIcon sx={{ fontSize: 14 }} /> Action By</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.addedBy}</div>
                      </div>
                    )}
                    {n.metadata?.role && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', width: '120px', flexShrink: 0 }}><PersonAddIcon sx={{ fontSize: 14 }} /> Role</div>
                        <div style={{ textAlign: 'right' }}><span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>{n.metadata.role}</span></div>
                      </div>
                    )}
                    {typeof n.metadata?.currentQuotaMB === 'number' && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Current Quota</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.currentQuotaMB} MB</div>
                      </div>
                    )}
                    {typeof n.metadata?.requestedMB === 'number' && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Requested</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.requestedMB} MB</div>
                      </div>
                    )}
                    {typeof n.metadata?.approvedMB === 'number' && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Approved</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.approvedMB} MB</div>
                      </div>
                    )}
                    {n.metadata?.status && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Status</div>
                        <div style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>{n.metadata.status}</div>
                      </div>
                    )}
                    {n.metadata?.requestedAt && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Requested On</div>
                        <div style={{ color: '#1e293b', fontWeight: 500, textAlign: 'right' }}>{formatDate(n.metadata.requestedAt)}</div>
                      </div>
                    )}
                    {n.metadata?.reviewedAt && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#64748b', width: '120px', flexShrink: 0 }}>Reviewed On</div>
                        <div style={{ color: '#1e293b', fontWeight: 500, textAlign: 'right' }}>{formatDate(n.metadata.reviewedAt)}</div>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '13px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', width: '120px', flexShrink: 0 }}> Time</div>
                      <div style={{ color: '#1e293b', fontWeight: 500, textAlign: 'right' }}>{formatDate(n.createdAt)} ({timeAgo(n.createdAt)})</div>
                    </div>
                  </div>


                  {n.metadata?.workspaceId && (
                    <div style={{ marginBottom: '24px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: '12px' }}>Related Actions</div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <Link href={`/dashboard?workspace=${n.metadata.workspaceId}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flex: 1, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '9px', fontSize: '13px', fontWeight: 600, color: '#0f172a', textDecoration: 'none' }} onClick={onClose}>
                          <OpenInNewIcon sx={{ fontSize: 14 }} /> Open Workspace
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid #e2e8f0' }}>
                  {!n.read && (
                    <button 
                      onClick={() => markAsRead(n._id)}
                      style={{ flex: 1, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px', fontSize: '13.5px', fontWeight: 700, color: '#2563eb', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    >
                      <CheckIcon sx={{ fontSize: 16 }} /> Mark as read
                    </button>
                  )}
                  <button 
                    onClick={(e) => handleDelete(e, n._id)}
                    style={{ flex: n.read ? 1 : 'none', padding: '10px 20px', background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '8px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <DeleteIcon sx={{ fontSize: 16 }} /> Delete
                  </button>
                </div>
              </>
            )
          })() : null}
        </div>
      </div>
    </div>
    </>
  )
}
