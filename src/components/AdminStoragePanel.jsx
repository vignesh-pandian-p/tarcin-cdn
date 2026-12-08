"use client"
import React, { useState, useEffect } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'
import CloudIcon from '@mui/icons-material/Cloud'
import StorageIcon from '@mui/icons-material/Storage'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import LinkOffIcon from '@mui/icons-material/LinkOff'
import AutorenewIcon from '@mui/icons-material/Autorenew'

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export default function AdminStoragePanel({ onConfigUpdated }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testingGdrive, setTestingGdrive] = useState(false)
  const [testingS3, setTestingS3] = useState(false)
  const [stats, setStats] = useState({
    gridfs: { fileCount: 0, totalBytes: 0 },
    s3: { fileCount: 0, totalBytes: 0 },
    gdrive: { fileCount: 0, totalBytes: 0 },
  })
  const [cfg, setCfg] = useState({
    enabledProviders: { gridfs: true, s3: false, gdrive: false },
    defaultProvider: 'gridfs',
    s3: {
      endpoint: '',
      region: 'auto',
      bucket: '',
      forcePathStyle: false,
      configured: false,
      accessKeyId: '',
      secretAccessKey: '',
    },
    gdrive: {
      authMode: 'oauth2',
      oauthClientId: '',
      oauthClientSecret: '',
      oauthRedirectUri: '',
      serviceAccountJson: '',
      rootFolderId: '',
      sharedDriveId: '',
      folderSyncEnabled: true,
      connected: false,
      connectedEmail: '',
      hasClientSecret: false,
    },
  })

  const loadConfig = async (showSpinner = true) => {
    if (showSpinner) setLoading(true)
    try {
      const { data } = await api.get('/admin/storage/config')
      setStats(data.stats || stats)
      const c = data.config || {}
      setCfg({
        enabledProviders: c.enabledProviders || { gridfs: true, s3: false, gdrive: false },
        defaultProvider: c.defaultProvider || 'gridfs',
        s3: {
          endpoint: c.s3?.endpoint || '',
          region: c.s3?.region || 'auto',
          bucket: c.s3?.bucket || '',
          forcePathStyle: Boolean(c.s3?.forcePathStyle),
          configured: Boolean(c.s3?.configured),
          accessKeyId: '',
          secretAccessKey: '',
        },
        gdrive: {
          authMode: c.gdrive?.authMode && c.gdrive.authMode !== 'none' ? c.gdrive.authMode : 'oauth2',
          oauthClientId: c.gdrive?.oauthClientId || '',
          oauthClientSecret: '',
          oauthRedirectUri: c.gdrive?.oauthRedirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/api/integrations/gdrive/callback` : ''),
          serviceAccountJson: '',
          rootFolderId: c.gdrive?.rootFolderId || '',
          sharedDriveId: c.gdrive?.sharedDriveId || '',
          folderSyncEnabled: c.gdrive?.folderSyncEnabled !== false,
          connected: Boolean(c.gdrive?.connected),
          connectedEmail: c.gdrive?.connectedEmail || '',
          hasClientSecret: Boolean(c.gdrive?.hasClientSecret),
        },
      })
      if (onConfigUpdated) onConfigUpdated(c)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load storage config')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api.get('/admin/storage/config')
      .then(({ data }) => {
        if (!active) return
        setStats(data.stats || {
          gridfs: { fileCount: 0, totalBytes: 0 },
          s3: { fileCount: 0, totalBytes: 0 },
          gdrive: { fileCount: 0, totalBytes: 0 },
        })
        const c = data.config || {}
        setCfg({
          enabledProviders: c.enabledProviders || { gridfs: true, s3: false, gdrive: false },
          defaultProvider: c.defaultProvider || 'gridfs',
          s3: {
            endpoint: c.s3?.endpoint || '',
            region: c.s3?.region || 'auto',
            bucket: c.s3?.bucket || '',
            forcePathStyle: Boolean(c.s3?.forcePathStyle),
            configured: Boolean(c.s3?.configured),
            accessKeyId: '',
            secretAccessKey: '',
          },
          gdrive: {
            authMode: c.gdrive?.authMode && c.gdrive.authMode !== 'none' ? c.gdrive.authMode : 'oauth2',
            oauthClientId: c.gdrive?.oauthClientId || '',
            oauthClientSecret: '',
            oauthRedirectUri: c.gdrive?.oauthRedirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/api/integrations/gdrive/callback` : ''),
            serviceAccountJson: '',
            rootFolderId: c.gdrive?.rootFolderId || '',
            sharedDriveId: c.gdrive?.sharedDriveId || '',
            folderSyncEnabled: c.gdrive?.folderSyncEnabled !== false,
            connected: Boolean(c.gdrive?.connected),
            connectedEmail: c.gdrive?.connectedEmail || '',
            hasClientSecret: Boolean(c.gdrive?.hasClientSecret),
          },
        })
        if (onConfigUpdated) onConfigUpdated(c)
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load storage config')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const saveConfig = async (overrides = null) => {
    setSaving(true)
    try {
      const stateToSave = overrides || cfg
      const payload = {
        enabledProviders: stateToSave.enabledProviders,
        defaultProvider: stateToSave.defaultProvider,
        s3: {
          endpoint: stateToSave.s3.endpoint,
          region: stateToSave.s3.region,
          bucket: stateToSave.s3.bucket,
          forcePathStyle: stateToSave.s3.forcePathStyle,
          ...(stateToSave.s3.accessKeyId ? { accessKeyId: stateToSave.s3.accessKeyId } : {}),
          ...(stateToSave.s3.secretAccessKey ? { secretAccessKey: stateToSave.s3.secretAccessKey } : {}),
        },
        gdrive: {
          authMode: stateToSave.gdrive.authMode,
          oauthClientId: stateToSave.gdrive.oauthClientId,
          oauthRedirectUri: stateToSave.gdrive.oauthRedirectUri,
          rootFolderId: stateToSave.gdrive.rootFolderId,
          sharedDriveId: stateToSave.gdrive.sharedDriveId,
          folderSyncEnabled: stateToSave.gdrive.folderSyncEnabled,
          ...(stateToSave.gdrive.oauthClientSecret ? { oauthClientSecret: stateToSave.gdrive.oauthClientSecret } : {}),
          ...(stateToSave.gdrive.serviceAccountJson ? { serviceAccountJson: stateToSave.gdrive.serviceAccountJson } : {}),
        },
      }
      const { data } = await api.patch('/admin/storage/config', payload)
      toast.success('Storage policy & provider settings saved')
      setStats(data.stats || stats)
      await loadConfig()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save configuration')
    } finally {
      setSaving(false)
    }
  }

  const handleConnectGdrive = async () => {
    try {
      await saveConfig()
      const { data } = await api.get('/admin/storage/gdrive/connect')
      if (data.authUrl) {
        window.location.href = data.authUrl
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not initiate Google OAuth')
    }
  }

  const handleTestGdrive = async () => {
    setTestingGdrive(true)
    try {
      const { data } = await api.post('/admin/storage/gdrive/test')
      toast.success(`Google Drive connected (${data.accountEmail || 'OK'}${data.rootFolderName ? ` — Root: ${data.rootFolderName}` : ''})`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google Drive test failed')
    } finally {
      setTestingGdrive(false)
    }
  }

  const handleDisconnectGdrive = async () => {
    setSaving(true)
    try {
      await api.delete('/admin/storage/gdrive/disconnect')
      toast.success('Google Drive disconnected')
      await loadConfig()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to disconnect')
    } finally {
      setSaving(false)
    }
  }

  const handleTestS3 = async () => {
    setTestingS3(true)
    try {
      const { data } = await api.post('/admin/storage/s3/test')
      toast.success(`S3 bucket "${data.bucket}" reachable`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'S3 connection failed')
    } finally {
      setTestingS3(false)
    }
  }

  if (loading) {
    return <div className="adm-loading"><AutorenewIcon className="spin" sx={{ fontSize: 18 }} /> Loading storage configuration...</div>
  }

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px', background: '#fff' }}>
      {/* Global Default & Active Platform Toggles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
        {[
          { key: 'gridfs', title: 'MongoDB GridFS (Built-in)', desc: 'Default local MongoDB binary storage' },
          { key: 's3', title: 'S3 / Cloudflare R2 / MinIO', desc: 'Object storage with byte-range streaming' },
          { key: 'gdrive', title: 'Google Drive API (Admin-Only)', desc: 'Mirrors folders & stores blobs in Drive' },
        ].map((p) => {
          const enabled = Boolean(cfg.enabledProviders[p.key])
          const st = stats[p.key] || { fileCount: 0, totalBytes: 0 }
          return (
            <div key={p.key} style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '16px', background: enabled ? '#f8faff' : '#fff' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#1e293b', fontSize: '14px' }}>
                  {p.key === 'gdrive' ? <CloudIcon sx={{ fontSize: 18, color: '#2563eb' }} /> : <StorageIcon sx={{ fontSize: 18, color: '#2563eb' }} />}
                  {p.title}
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: p.key === 'gridfs' ? 'default' : 'pointer', fontSize: '12px', fontWeight: 700, color: enabled ? '#16a34a' : '#64748b' }}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={p.key === 'gridfs'}
                    onChange={(e) => setCfg(prev => ({
                      ...prev,
                      enabledProviders: { ...prev.enabledProviders, [p.key]: e.target.checked },
                    }))}
                  />
                  {enabled ? 'Enabled' : 'Disabled'}
                </label>
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px' }}>{p.desc}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                <span>{st.fileCount} files</span>
                <span>{formatBytes(st.totalBytes)}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Default New User Storage Policy */}
      <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>Default Platform for Unassigned Users</div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>Only Admins can enable external platforms or assign users/workspaces to S3 or Google Drive.</div>
        </div>
        <select
          value={cfg.defaultProvider}
          onChange={(e) => setCfg(prev => ({ ...prev, defaultProvider: e.target.value }))}
          className="adm-modal-input"
          style={{ width: '220px' }}
        >
          <option value="gridfs">MongoDB GridFS</option>
          {cfg.enabledProviders.s3 && <option value="s3">S3 / R2 / MinIO</option>}
          {cfg.enabledProviders.gdrive && <option value="gdrive">Google Drive API</option>}
        </select>
      </div>

      {/* Google Drive Admin Configuration */}
      <div style={{ border: '1.5px solid #dbeafe', borderRadius: '14px', padding: '18px', background: '#fafcff' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CloudIcon sx={{ fontSize: 20, color: '#2563eb' }} />
            <span style={{ fontWeight: 800, fontSize: '15px', color: '#1e293b' }}>Google Drive API Integration (Admin-Only)</span>
            {cfg.gdrive.connected && (
              <span className="adm-role-badge" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                <CheckCircleIcon sx={{ fontSize: 12 }} /> Connected{cfg.gdrive.connectedEmail ? `: ${cfg.gdrive.connectedEmail}` : ''}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="adm-modal-btn ghost" onClick={handleTestGdrive} disabled={testingGdrive}>
              {testingGdrive ? 'Testing...' : 'Test Connection'}
            </button>
            {cfg.gdrive.connected && (
              <button type="button" className="adm-modal-btn ghost" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={handleDisconnectGdrive}>
                <LinkOffIcon sx={{ fontSize: 14 }} /> Disconnect
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div className="adm-form-group">
            <label>Auth Mode</label>
            <select
              className="adm-modal-input"
              value={cfg.gdrive.authMode}
              onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, authMode: e.target.value } }))}
            >
              <option value="oauth2">Admin OAuth2 Account</option>
              <option value="service_account">Service Account JSON (Shared Drive)</option>
            </select>
          </div>
          <div className="adm-form-group">
            <label>Root Folder ID (optional)</label>
            <input
              className="adm-modal-input"
              placeholder="Drive folder ID (auto-creates TarcinCDN if blank)"
              value={cfg.gdrive.rootFolderId}
              onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, rootFolderId: e.target.value } }))}
            />
          </div>
          <div className="adm-form-group">
            <label>Shared Drive ID (if Workspace Shared Drive)</label>
            <input
              className="adm-modal-input"
              placeholder="Optional Shared Drive ID"
              value={cfg.gdrive.sharedDriveId}
              onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, sharedDriveId: e.target.value } }))}
            />
          </div>
        </div>

        {cfg.gdrive.authMode === 'oauth2' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', alignItems: 'end' }}>
            <div className="adm-form-group">
              <label>Google OAuth Client ID</label>
              <input
                className="adm-modal-input"
                placeholder="xxxx.apps.googleusercontent.com"
                value={cfg.gdrive.oauthClientId}
                onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, oauthClientId: e.target.value } }))}
              />
            </div>
            <div className="adm-form-group">
              <label>Google OAuth Client Secret {cfg.gdrive.hasClientSecret ? '(Saved — enter to replace)' : ''}</label>
              <input
                type="password"
                className="adm-modal-input"
                placeholder={cfg.gdrive.hasClientSecret ? '••••••••••••' : 'Client Secret'}
                value={cfg.gdrive.oauthClientSecret}
                onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, oauthClientSecret: e.target.value } }))}
              />
            </div>
            <div className="adm-form-group">
              <label>Authorized Redirect URI</label>
              <input
                className="adm-modal-input"
                value={cfg.gdrive.oauthRedirectUri}
                onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, oauthRedirectUri: e.target.value } }))}
              />
            </div>
            <div>
              <button type="button" className="adm-btn-primary" onClick={handleConnectGdrive}>
                <CloudIcon sx={{ fontSize: 15 }} /> {cfg.gdrive.connected ? 'Reconnect Google Drive' : 'Connect Google Drive'}
              </button>
            </div>
          </div>
        ) : (
          <div className="adm-form-group">
            <label>Service Account Key JSON (paste full JSON; encrypted at rest)</label>
            <textarea
              rows={4}
              className="adm-modal-input"
              placeholder='{"type":"service_account","project_id":...}'
              value={cfg.gdrive.serviceAccountJson}
              onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, serviceAccountJson: e.target.value } }))}
            />
          </div>
        )}

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '12px', fontSize: '13px', color: '#334155', fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={cfg.gdrive.folderSyncEnabled}
            onChange={(e) => setCfg(prev => ({ ...prev, gdrive: { ...prev.gdrive, folderSyncEnabled: e.target.checked } }))}
          />
          Mirror TarcinCDN folder hierarchy into Google Drive automatically
        </label>
      </div>

      {/* S3 / R2 / MinIO Configuration */}
      <div style={{ border: '1.5px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <StorageIcon sx={{ fontSize: 18, color: '#2563eb' }} />
            <span style={{ fontWeight: 800, fontSize: '15px', color: '#1e293b' }}>S3 / Cloudflare R2 / MinIO Configuration</span>
            {cfg.s3.configured && (
              <span className="adm-role-badge" style={{ background: '#f0fdf4', color: '#16a34a' }}>Configured</span>
            )}
          </div>
          <button type="button" className="adm-modal-btn ghost" onClick={handleTestS3} disabled={testingS3}>
            {testingS3 ? 'Testing...' : 'Test S3 Connection'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div className="adm-form-group">
            <label>Endpoint URL (blank for AWS S3)</label>
            <input
              className="adm-modal-input"
              placeholder="https://<account>.r2.cloudflarestorage.com"
              value={cfg.s3.endpoint}
              onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, endpoint: e.target.value } }))}
            />
          </div>
          <div className="adm-form-group">
            <label>Region</label>
            <input
              className="adm-modal-input"
              placeholder="auto or us-east-1"
              value={cfg.s3.region}
              onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, region: e.target.value } }))}
            />
          </div>
          <div className="adm-form-group">
            <label>Bucket Name</label>
            <input
              className="adm-modal-input"
              placeholder="tarcin-cdn-assets"
              value={cfg.s3.bucket}
              onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, bucket: e.target.value } }))}
            />
          </div>
          <div className="adm-form-group">
            <label>Access Key ID (enter to set/update)</label>
            <input
              className="adm-modal-input"
              placeholder={cfg.s3.configured ? '••••••••' : 'Access Key ID'}
              value={cfg.s3.accessKeyId}
              onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, accessKeyId: e.target.value } }))}
            />
          </div>
          <div className="adm-form-group">
            <label>Secret Access Key (enter to set/update)</label>
            <input
              type="password"
              className="adm-modal-input"
              placeholder={cfg.s3.configured ? '••••••••' : 'Secret Access Key'}
              value={cfg.s3.secretAccessKey}
              onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, secretAccessKey: e.target.value } }))}
            />
          </div>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginTop: '12px', fontSize: '13px', color: '#334155', fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={cfg.s3.forcePathStyle}
            onChange={(e) => setCfg(prev => ({ ...prev, s3: { ...prev.s3, forcePathStyle: e.target.checked } }))}
          />
          Use path-style addressing (recommended for MinIO)
        </label>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="adm-btn-primary" onClick={() => saveConfig()} disabled={saving}>
          {saving ? 'Saving...' : 'Save Storage Configuration'}
        </button>
      </div>
    </div>
  )
}
