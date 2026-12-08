"use client"
import React, { useEffect, useState } from 'react'
import AutorenewIcon from '@mui/icons-material/Autorenew'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import UploadIcon from '@mui/icons-material/Upload'
import ErrorIcon from '@mui/icons-material/Error'
import HistoryIcon from '@mui/icons-material/History'
import UndoIcon from '@mui/icons-material/Undo'
import DeleteIcon from '@mui/icons-material/Delete'
import api from '../api/axios'
import toast from 'react-hot-toast'

export default function ReplaceAssetModal({
  targetItem,
  imageName,
  imageExt,
  replaceFile,
  replaceProgress,
  loading,
  error,
  normalizeAssetUrl,
  formatSize,
  splitFileNameParts,
  onCopyUrl,
  onSelectFile,
  onChangeName,
  onSubmit,
  onVersionRestored,
  onClose,
}) {
  const [versions, setVersions] = useState([])
  const [versionBusyId, setVersionBusyId] = useState(null)
  const targetId = targetItem?._id
  const targetMarker = `${targetId || ''}:${targetItem?.size || 0}:${targetItem?.updatedAt || ''}`
  const [loadedMarker, setLoadedMarker] = useState('')
  const versionsLoading = Boolean(targetId) && loadedMarker !== targetMarker

  useEffect(() => {
    if (!targetId) return
    let active = true
    api.get(`/images/${targetId}/versions`)
      .then(({ data }) => { if (active) setVersions(data.versions || []) })
      .catch(() => { if (active) setVersions([]) })
      .finally(() => { if (active) setLoadedMarker(targetMarker) })
    return () => { active = false }
  }, [targetId, targetMarker])

  if (!targetItem) return null

  const handleRestore = async (ver) => {
    setVersionBusyId(ver._id)
    try {
      const { data } = await api.post(`/images/${targetItem._id}/versions/${ver._id}/restore`)
      toast.success(`Restored version v${ver.versionNumber}`)
      if (onVersionRestored) onVersionRestored(data.image)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to restore version')
    } finally {
      setVersionBusyId(null)
    }
  }

  const handleDeleteVersion = async (ver) => {
    setVersionBusyId(ver._id)
    try {
      await api.delete(`/images/${targetItem._id}/versions/${ver._id}`)
      setVersions(prev => prev.filter(v => v._id !== ver._id))
      toast.success(`Removed archived version v${ver.versionNumber}`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete version')
    } finally {
      setVersionBusyId(null)
    }
  }

  return (
    <div className="tcdn-modal-overlay" onClick={onClose}>
      <div className="tcdn-modal" style={{ width: '510px', maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div className="tcdn-modal-head" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AutorenewIcon sx={{ fontSize: 18, color: '#2563eb' }} /> Replace File
          </div>
          <button type="button" className="tcdn-icon-btn" onClick={onClose} aria-label="Close replace file modal">
            <CloseIcon sx={{ fontSize: 16 }} />
          </button>
        </div>

        <div className="tcdn-modal-body" style={{ gap: '14px' }}>
          <div style={{ background: '#f0f6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px', display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Constant CDN URL</span>
              <button type="button" className="tcdn-modal-btn ghost" style={{ padding: '3px 10px', fontSize: '11px' }} onClick={() => onCopyUrl(targetItem)}>
                <ContentCopyIcon sx={{ fontSize: 11 }} /> Copy URL
              </button>
            </div>
            <div style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#1e293b', wordBreak: 'break-all' }}>
              {normalizeAssetUrl(targetItem.cdnUrl)}
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569' }}>
              Current: <strong>{targetItem.originalName}</strong> ({formatSize(targetItem.size)}) — this URL will stay unchanged.
            </div>
          </div>

          <label
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
            onDrop={(e) => {
              e.preventDefault()
              e.stopPropagation()
              const file = e.dataTransfer?.files?.[0]
              onSelectFile(file)
            }}
            style={{
              border: '2px dashed #93c5fd',
              borderRadius: '12px',
              padding: '20px 16px',
              textAlign: 'center',
              background: replaceFile ? '#f0fdf4' : '#f8faff',
              borderColor: replaceFile ? '#86efac' : '#93c5fd',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s',
            }}
          >
            <input
              type="file"
              accept={imageExt || undefined}
              style={{ display: 'none' }}
              disabled={loading}
              onChange={(e) => {
                const file = e.target.files?.[0] || null
                e.target.value = ''
                onSelectFile(file)
              }}
            />
            <UploadIcon sx={{ fontSize: 28, color: replaceFile ? '#16a34a' : '#2563eb' }} />
            {replaceFile ? (
              <>
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#166534' }}>{replaceFile.name}</span>
                <span style={{ fontSize: '12px', color: '#475569' }}>
                  {formatSize(replaceFile.size)}
                  {(() => {
                    const delta = replaceFile.size - (targetItem.size || 0)
                    if (delta === 0) return ' (same size)'
                    return delta > 0 ? ` (+${formatSize(delta)})` : ` (-${formatSize(Math.abs(delta))})`
                  })()}
                </span>
              </>
            ) : (
              <>
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>Click to select replacement file</span>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  {imageExt
                    ? `Only ${imageExt.toUpperCase().slice(1)} (${imageExt}) files allowed · Max 100 MB`
                    : 'Files without extension only · Max 100 MB'}
                </span>
              </>
            )}
          </label>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>Display file name</span>
              {replaceFile && splitFileNameParts(replaceFile.name).base !== imageName && (
                <button
                  type="button"
                  onClick={() => onChangeName(splitFileNameParts(replaceFile.name).base)}
                  style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  Use &ldquo;{replaceFile.name}&rdquo;
                </button>
              )}
            </div>
            <div className="tcdn-modal-input-wrap">
              <input
                value={imageName}
                onChange={e => onChangeName(e.target.value)}
                placeholder="File name"
                disabled={loading}
              />
              {imageExt && <span>{imageExt}</span>}
            </div>
          </div>

          {loading && (
            <div style={{ display: 'grid', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#2563eb', fontWeight: 600 }}>
                <span>Uploading replacement...</span>
                <span>{replaceProgress}%</span>
              </div>
              <div className="tcdn-upload-track" style={{ maxWidth: '100%', height: '6px' }}>
                <div className="tcdn-upload-fill" style={{ width: `${replaceProgress}%` }} />
              </div>
            </div>
          )}

          {/* Previous Revisions (Rollback) */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', display: 'grid', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              <HistoryIcon sx={{ fontSize: 15, color: '#64748b' }} />
              Version History ({versions.length})
            </div>
            {versionsLoading ? (
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>Loading revisions...</div>
            ) : versions.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>No archived revisions yet. Previous files are archived automatically on update.</div>
            ) : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {versions.map((ver) => (
                  <div key={ver._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        v{ver.versionNumber} · {ver.originalName}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {formatSize(ver.size)} · {new Date(ver.createdAt).toLocaleString('en-GB')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="tcdn-modal-btn ghost"
                        style={{ padding: '4px 9px', fontSize: '11px' }}
                        disabled={loading || versionBusyId === ver._id}
                        onClick={() => handleRestore(ver)}
                        title="Restore this version as active CDN asset"
                      >
                        <UndoIcon sx={{ fontSize: 13 }} /> Restore
                      </button>
                      <button
                        type="button"
                        className="tcdn-icon-btn"
                        disabled={loading || versionBusyId === ver._id}
                        onClick={() => handleDeleteVersion(ver)}
                        title="Delete archived version"
                      >
                        <DeleteIcon sx={{ fontSize: 13, color: '#dc2626' }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {error}</p>}
        </div>

        <div className="tcdn-modal-foot">
          <button className="tcdn-modal-btn ghost" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="tcdn-modal-btn primary" onClick={onSubmit} disabled={loading || !replaceFile}>
            {loading && <AutorenewIcon className="spin" sx={{ fontSize: 13 }} />} Update Asset
          </button>
        </div>
      </div>
    </div>
  )
}
