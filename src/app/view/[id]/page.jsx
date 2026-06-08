"use client"
import AutorenewIcon from '@mui/icons-material/Autorenew';
import ErrorIcon from '@mui/icons-material/Error';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import FolderIcon from '@mui/icons-material/Folder';
import dynamic from 'next/dynamic';
const PDFViewer = dynamic(() => import('../../../components/PDFViewer'), {
  ssr: false,
  loading: () => <div style={{ padding: '20px', color: '#64748b', textAlign: 'center' }}>Loading PDF Engine...</div>
});

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'

import api from '../../../api/axios'
import { API_BASE_URL } from '../../../config/env'
import { useAuthStore } from '../../../stores/useAuthStore'

function addCdnViewParams(url, eventId, extra = {}) {
  const [base, hash] = String(url || '').split('#')
  const params = new URLSearchParams({ ...extra, view: '1', ve: eventId })
  return `${base}${base.includes('?') ? '&' : '?'}${params.toString()}${hash ? `#${hash}` : ''}`
}

export default function ViewAssetPage() {
  const { id } = useParams()
  const authStore = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState(null)
  const viewEventId = useRef('')
  const viewTracked = useRef(false)

  // Track view ONCE per mount — separate from the auth-dependent loader
  const getViewEventId = useCallback(() => {
    if (!viewEventId.current) {
      viewEventId.current = `${id}-${Date.now()}-${Math.random().toString(36).slice(2)}`
    }
    return viewEventId.current
  }, [id])

  const trackRenderedView = useCallback(() => {
    if (!id || viewTracked.current) return
    viewTracked.current = true
    api.post(`/images/track-view/${id}`, { eventId: getViewEventId() }).catch(() => {})
  }, [getViewEventId, id])

  useEffect(() => {
    if (!id) return

    const loadAsset = async () => {
      setLoading(true)
      try {
        const res = await api.get(`/images/asset/${id}`)
        const asset = res.data.image
        if (!asset) throw new Error('Asset not found')

        const textTypes = ['text/plain', 'application/json', 'application/xml']
        const isConvertible = ['application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip','application/x-zip-compressed'].includes(asset.mimeType)
        
        const getDownloadUrl = (a) => a?.cdnUrl?.replace('/cdn/', '/api/download/') || a?.cdnUrl
        const eventId = getViewEventId()
        const cdnViewUrl = (url, extra) => addCdnViewParams(url, eventId, extra)

        const ext = asset.originalName?.split('.').pop()?.toLowerCase() || ''
        const codeExts = new Set(['py','js','ts','jsx','tsx','java','c','cpp','cs','go','rb','php','swift','kt','rs','r','m','h','hpp','lua','pl','scala','sql','sh','bash','zsh','fish','ps1','bat','cmd','yml','yaml','toml','ini','cfg','env','dockerfile','makefile','gradle','cmake','tf','hcl','dart','vue','svelte','html','css','scss','sass','less','xml','json','md','mdx','graphql','proto','asm','s','vb','f90','jl'])

        if (asset.type === 'image') {
          setViewer({ type: 'image', url: cdnViewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
        } else if (asset.type === 'video') {
          setViewer({ type: 'video', url: cdnViewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
        } else if (asset.type === 'audio' || asset.mimeType?.startsWith('audio/')) {
          setViewer({ type: 'audio', url: cdnViewUrl(asset.cdnUrl), title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
        } else if (asset.mimeType === 'application/pdf') {
          setViewer({ type: 'pdf', url: cdnViewUrl(asset.cdnUrl, { raw: 'true' }), title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
        } else if ((asset.type === 'document' && textTypes.includes(asset.mimeType)) || asset.type === 'code' || codeExts.has(ext)) {
          setViewer({ type: 'text', title: asset.originalName, content: 'Loading...', downloadUrl: getDownloadUrl(asset) })
          try {
            const fetchRes = await fetch(cdnViewUrl(asset.cdnUrl, { raw: 'true' }))
            const text = await fetchRes.text()
            setViewer(p => ({ ...p, content: text }))
          } catch {
            setViewer(p => ({ ...p, content: 'Error loading text content.' }))
          }
        } else if (isConvertible) {
          const isZip = ['application/zip','application/x-zip-compressed'].includes(asset.mimeType)
          setViewer({ type: 'converting', title: asset.originalName, content: isZip ? 'Reading archive...' : 'Converting document...', downloadUrl: getDownloadUrl(asset) })
          
          try {
            const response = await fetch(`/api/convert/${asset._id}`, { headers: { 'Authorization': `Bearer ${authStore.token}` } })
            if (!response.ok) throw new Error('Server error during conversion')
            const contentType = response.headers.get('content-type') || ''
            
            if (isZip) {
              const zipData = await response.json()
              setViewer({ type: 'zip', title: asset.originalName, zipData, downloadUrl: getDownloadUrl(asset) })
              trackRenderedView()
            } else if (contentType.includes('application/pdf')) {
              const blob = await response.blob()
              const blobUrl = URL.createObjectURL(blob)
              setViewer({ type: 'pdf', url: blobUrl, title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
              trackRenderedView()
            } else if (contentType.includes('text/html')) {
              let htmlContent = await response.text()
              htmlContent = htmlContent.replace('</head>', '<style>.modal-head{display:none!important} .modal{max-width:none!important;border-radius:0!important;border:none!important;box-shadow:none!important;height:100vh!important;margin:0!important} body{padding:0!important;margin:0!important;background:transparent!important}</style></head>')
              setViewer({ type: 'html-doc', title: asset.originalName, content: htmlContent, downloadUrl: getDownloadUrl(asset) })
              trackRenderedView()
            } else {
              throw new Error('Unexpected conversion format')
            }
          } catch (convertErr) {
            setViewer({ type: 'error', title: asset.originalName, content: 'Failed to convert document for viewing.', downloadUrl: getDownloadUrl(asset) })
          }
        } else {
          setViewer({ type: 'unknown', title: asset.originalName, downloadUrl: getDownloadUrl(asset) })
        }
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load asset')
      } finally {
        setLoading(false)
      }
    }

    loadAsset()
  }, [id, authStore.token, getViewEventId, trackRenderedView])

  useEffect(() => {
    if (viewer?.title) {
      document.title = `TarcinCDN - ${viewer.title}`
    } else {
      document.title = 'TarcinCDN'
    }
    
    // Ensure favicon is present
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = '/tarcin-cdn-logo.svg'
  }, [viewer?.title])

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8faff', fontFamily: 'sans-serif' }}>
        <AutorenewIcon sx={{ fontSize: 32, color: '#2563eb',  animation: 'spin 1s linear infinite'  }} />
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
        <p style={{ marginTop: '16px', color: '#64748b', fontWeight: 500 }}>Loading viewer...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8faff', fontFamily: 'sans-serif' }}>
        <ErrorIcon sx={{ fontSize: 48, color: '#ef4444' }} />
        <h2 style={{ marginTop: '16px', color: '#0f172a' }}>Error</h2>
        <p style={{ marginTop: '8px', color: '#64748b' }}>{error}</p>
      </div>
    )
  }

  if (!viewer) return null

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#f0f5ff', fontFamily: '"Ubuntu", sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, overflow: 'hidden', flexShrink: 0 }}>
            <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '15px' }}>{viewer.title}</span>
        </div>
        {viewer.downloadUrl && (
          <a href={viewer.downloadUrl} download style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, background: '#2563eb', color: '#fff', textDecoration: 'none', borderRadius: '8px', transition: '0.15s' }} title="Download">
            <FileDownloadIcon sx={{ fontSize: 20 }} />
          </a>
        )}
      </div>

      {/* Viewer Content */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 0 }}>
        {viewer.type === 'converting' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#64748b' }}>
            <AutorenewIcon sx={{ fontSize: 32, color: '#2563eb',  animation: 'spin 1s linear infinite'  }} />
            <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
            <p style={{ marginTop: '16px', fontWeight: 500 }}>{viewer.content}</p>
          </div>
        )}

        {viewer.type === 'image' && (
          <img src={viewer.url} alt={viewer.title} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        )}

        {viewer.type === 'video' && (
          <video src={viewer.url} controls autoPlay style={{ maxWidth: '100%', maxHeight: '100%' }} />
        )}

        {viewer.type === 'audio' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', background: '#fff', padding: '40px', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f0f6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
            </div>
            <audio src={viewer.url} controls autoPlay style={{ width: '100%', minWidth: '300px' }} />
          </div>
        )}

        {viewer.type === 'pdf' && (
          <PDFViewer fileUrl={viewer.url} />
        )}

        {viewer.type === 'html-doc' && (
          <iframe srcDoc={viewer.content} style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }} title={viewer.title} />
        )}

        {viewer.type === 'text' && (
          <pre style={{ width: '100%', height: '100%', margin: 0, padding: '24px', background: '#fff', overflow: 'auto', border: 'none', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '14px', color: '#334155' }}>
            {viewer.content}
          </pre>
        )}

        {viewer.type === 'zip' && (
          <div style={{ width: '100%', maxWidth: '800px', height: '100%', background: '#fff', borderRadius: '12px', padding: '24px', overflowY: 'auto', border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginBottom: '16px', color: '#0f172a' }}>Archive Contents</h3>
            {viewer.zipData?.entries?.map((entry, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ fontSize: '14px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {entry.isDirectory ? <FolderIcon sx={{ fontSize: 17 }} /> : <InsertDriveFileIcon sx={{ fontSize: 17 }} />} {entry.name}
                </span>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>{entry.size ? (entry.size / 1024).toFixed(1) + ' KB' : ''}</span>
              </div>
            ))}
          </div>
        )}

        {viewer.type === 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#ef4444' }}>
            <ErrorIcon sx={{ fontSize: 48 }} />
            <p style={{ marginTop: '16px', fontWeight: 600 }}>{viewer.content}</p>
          </div>
        )}

        {viewer.type === 'unknown' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#64748b' }}>
            <InsertDriveFileIcon sx={{ fontSize: 64 }} />
            <p style={{ marginTop: '16px', fontWeight: 500 }}>No preview available for this file type.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function FileIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
      <polyline points="14 2 14 8 20 8"></polyline>
      <line x1="16" y1="13" x2="8" y2="13"></line>
      <line x1="16" y1="17" x2="8" y2="17"></line>
      <polyline points="10 9 9 9 8 9"></polyline>
    </svg>
  )
}
