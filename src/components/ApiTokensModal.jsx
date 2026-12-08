"use client"
import React from 'react'
import VpnKeyIcon from '@mui/icons-material/VpnKey'
import AutorenewIcon from '@mui/icons-material/Autorenew'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import ErrorIcon from '@mui/icons-material/Error'
import DeleteIcon from '@mui/icons-material/Delete'

export default function ApiTokensModal({
  apiTokenName,
  setApiTokenName,
  apiTokenLoading,
  generateApiToken,
  newApiToken,
  copyText,
  currentCurlPath,
  apiCommandFileName,
  setApiCommandFileName,
  curlExamples,
  apiTokenError,
  apiTokens,
  formatDate,
  revokeApiToken,
  onClose,
}) {
  return (
    <div className="tcdn-modal-overlay" onClick={onClose}>
      <div className="tcdn-modal" style={{ width: '760px', maxWidth: '94vw', maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="tcdn-modal-head"><VpnKeyIcon sx={{ fontSize: 16, color: '#5c9eff' }} /> API Tokens</div>
        <div className="tcdn-modal-body" style={{ overflowY: 'auto', minHeight: 0, display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input value={apiTokenName} onChange={e => setApiTokenName(e.target.value)} className="tcdn-modal-input" placeholder="Token name" />
            <button className="tcdn-modal-btn primary" onClick={generateApiToken} disabled={apiTokenLoading}>{apiTokenLoading && <AutorenewIcon sx={{ fontSize: 13 }} />} Generate</button>
          </div>
          {newApiToken && (
            <div style={{ border: '1px solid #bbf7d0', background: '#f0fdf4', borderRadius: '8px', padding: '12px', display: 'grid', gap: '10px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#16a34a' }}>Copy this token — it won&apos;t be shown again.</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className="tcdn-modal-input" value={newApiToken} readOnly />
                <button className="tcdn-modal-btn ghost" onClick={() => copyText(newApiToken, 'Token copied')}><ContentCopyIcon sx={{ fontSize: 13 }} /> Copy</button>
              </div>
            </div>
          )}
          <div style={{ display: 'grid', gap: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div><div style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>Folder path</div><input className="tcdn-modal-input" value={currentCurlPath} readOnly /></div>
              <div><div style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>File name</div><input className="tcdn-modal-input" value={apiCommandFileName} onChange={e => setApiCommandFileName(e.target.value)} placeholder="file.png" /></div>
            </div>
            {[
              ['Upload file', curlExamples.upload],
              ['Replace file (keep URL)', curlExamples.replace],
              ['List folder', curlExamples.list],
              ['View file info', curlExamples.view],
              ['Rename file', curlExamples.rename],
              ['Delete file', curlExamples.delete],
            ].map(([label, cmd]) => (
              <div key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{label}</span>
                  <button className="tcdn-modal-btn ghost" style={{ padding: '4px 10px' }} onClick={() => copyText(cmd, `${label} copied`)}><ContentCopyIcon sx={{ fontSize: 12 }} /> Copy</button>
                </div>
                <pre style={{ margin: 0, padding: '12px', borderRadius: '8px', background: '#f1f5f9', color: '#1e293b', overflowX: 'auto', fontSize: '11px', lineHeight: 1.5, border: '1px solid #e2e8f0', fontFamily: 'monospace' }}>{cmd}</pre>
              </div>
            ))}
          </div>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>Active tokens</div>
            {apiTokenError && <p className="tcdn-modal-error"><ErrorIcon sx={{ fontSize: 13 }} /> {apiTokenError}</p>}
            {apiTokenLoading && !apiTokens.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                <div className="tcdn-skeleton skeleton-list" style={{ height: '36px' }} />
                <div className="tcdn-skeleton skeleton-list" style={{ height: '36px' }} />
              </div>
            ) : apiTokens.length === 0 ? <span style={{ fontSize: '12px', color: '#334155' }}>No API tokens yet.</span> : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {apiTokens.map(token => (
                  <div key={token._id} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f8faff', borderRadius: '8px', padding: '10px 14px', border: '1px solid #e2e8f0' }}>
                    <VpnKeyIcon sx={{ fontSize: 14, color: '#5c9eff' }} />
                    <span style={{ flex: 1, fontSize: '13px', color: '#1e293b' }}>
                      {token.name}
                      <span style={{ display: 'block', fontSize: '11px', color: '#334155' }}>
                        {token.tokenPrefix} · Created {formatDate(token.createdAt)}{token.lastUsedAt ? ` · Last used ${formatDate(token.lastUsedAt)}` : ''}
                      </span>
                    </span>
                    <button className="tcdn-icon-btn danger" onClick={() => revokeApiToken(token._id)}><DeleteIcon sx={{ fontSize: 13 }} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="tcdn-modal-foot"><button className="tcdn-modal-btn primary" onClick={onClose}>Done</button></div>
      </div>
    </div>
  )
}
