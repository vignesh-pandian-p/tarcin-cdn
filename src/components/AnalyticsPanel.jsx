"use client"
import React, { useEffect, useState } from 'react'
import AssessmentIcon from '@mui/icons-material/Assessment'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import FolderIcon from '@mui/icons-material/Folder'
import VisibilityIcon from '@mui/icons-material/Visibility'
import CategoryIcon from '@mui/icons-material/Category'
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment'

import { useAnalyticsDB } from '../hooks/useAnalyticsDB'
import FileIcon from './FileIcon.jsx'

export default function AnalyticsPanel({ analyticsData, analyticsSearch, onOpenAsset }) {
  const [analyticsTab, setAnalyticsTab] = useState('all')
  const [analyticsSearchResults, setAnalyticsSearchResults] = useState(null)

  const {
    ready: dbReady,
    initialising: dbInitialising,
    topFiles,
    allFiles: dbAllFiles,
    typeBreakdown,
    insights,
    searchFiles: dbSearchFiles,
  } = useAnalyticsDB(analyticsData)

  useEffect(() => {
    if (!dbReady || !analyticsSearch.trim()) return
    const timer = setTimeout(async () => {
      const results = await dbSearchFiles(analyticsSearch)
      setAnalyticsSearchResults(results)
    }, 250)
    return () => clearTimeout(timer)
  }, [analyticsSearch, dbReady, dbSearchFiles])

  const tabBtnStyle = (active) => ({
    padding: '8px 18px',
    border: active ? 'none' : '1.5px solid #e2e8f0',
    background: active ? '#2563eb' : '#fff',
    color: active ? '#fff' : '#475569',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: active ? '0 2px 8px rgba(37,99,235,0.25)' : 'none',
    transition: 'all 0.2s',
    fontFamily: 'inherit',
  })

  const effectiveSearchResults = analyticsSearch.trim() ? analyticsSearchResults : null
  const displayFiles = analyticsTab === 'all'
    ? (effectiveSearchResults !== null ? effectiveSearchResults : dbAllFiles)
    : topFiles

  const maxViews = Math.max(1, ...displayFiles.map(f => f.views || 0))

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
      <div className="tcdn-section-header" style={{ paddingTop: '4px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[['all', 'All Files'], ['top10', 'Top 10'], ['bytype', 'By Type'], ['insights', 'Insights']].map(([key, label]) => (
            <button key={key} onClick={() => setAnalyticsTab(key)} style={tabBtnStyle(analyticsTab === key)}>{label}</button>
          ))}
        </div>
      </div>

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
              <div
                key={file.id + '_' + idx}
                style={{ background: '#fff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 1px 6px rgba(15,23,42,0.04)' }}
                onClick={() => onOpenAsset(assetObj)}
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
                const colors = ['#2563eb', '#7c3aed', '#0891b2', '#059669', '#d97706', '#dc2626', '#db2777', '#64748b']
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

      {analyticsTab === 'insights' && (
        <div>
          {!insights ? (
            <div style={{ padding: '48px', textAlign: 'center', color: '#64748b' }}>Loading insights…</div>
          ) : (
            <div>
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
}
