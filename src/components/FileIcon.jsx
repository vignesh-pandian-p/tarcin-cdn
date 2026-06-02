import React from 'react'

/**
 * Professional File Icon Component
 * High-legibility version with refined strokes and larger badge text.
 */
const FileIcon = ({ extension, mimeType, size = 48, color }) => {
  const ext = (extension || '').toLowerCase()
  const mime = (mimeType || '').toLowerCase()

  // Theme identification
  let themeColor = '#71717a'
  let label = 'PLAIN'
  let isWideBadge = false
  let innerType = 'lines'

  if (mime === 'application/pdf' || ext === 'pdf') {
    themeColor = '#ef4444'
    label = 'PDF'
    innerType = 'pdf'
  } else if (mime.includes('word') || mime.includes('officedocument.wordprocessingml') || ['doc', 'docx'].includes(ext)) {
    themeColor = '#2563eb'
    label = 'DOCUMENT'
    isWideBadge = true
    innerType = 'lines'
  } else if (mime.includes('spreadsheet') || mime === 'text/csv' || mime.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) {
    themeColor = '#107c10'
    label = 'CSV'
    innerType = 'grid'
  } else if (mime.includes('presentation') || mime.includes('powerpoint') || ['ppt', 'pptx'].includes(ext)) {
    themeColor = '#f97316'
    label = 'PRST'
    isWideBadge = true
    innerType = 'lines'
  } else if (mime === 'text/html' || ext === 'html') {
    themeColor = '#374151'
    label = 'HTML'
    innerType = 'code'
  } else if (mime.includes('zip') || mime.includes('compressed') || mime.includes('tar') || mime.includes('archive') || ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    themeColor = '#4b5563'
    label = 'ARCHIVE' // Slightly shorter than X-ZIP-COMPRESSED for legibility
    isWideBadge = true
    innerType = 'zip'
  } else if (mime.includes('audio') || ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) {
    themeColor = '#db2777'
    label = 'AUDIO'
    innerType = 'lines'
  } else if (['js', 'ts', 'jsx', 'tsx', 'py', 'json', 'xml', 'cpp', 'java'].includes(ext)) {
    themeColor = '#7c3aed'
    label = ext.toUpperCase()
    innerType = 'code'
  }

  if (color) themeColor = color

  // We use a 48x48 viewbox for better resolution of details
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 48 48" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      style={{ overflow: 'visible' }}
    >
      {/* File Body */}
      <path 
        d="M28 4H12C9.79086 4 8 5.79086 8 8V40C8 42.2091 9.79086 44 12 44H36C38.2091 44 40 42.2091 40 40V16L28 4Z" 
        fill="white" 
        stroke={innerType === 'grid' ? '#107c10' : '#71717a'} 
        strokeWidth="3" 
        strokeLinejoin="round" 
      />
      <path d="M28 4V16H40" stroke={innerType === 'grid' ? '#107c10' : '#71717a'} strokeWidth="3" strokeLinejoin="round" />

      {/* Internal Icons - Positioned for clarity */}
      {innerType === 'grid' && (
        <g transform="translate(14, 24)" stroke="#107c10" strokeWidth="2.5">
            <rect x="0" y="0" width="20" height="14" rx="1.5" />
            <line x1="0" y1="7" x2="20" y2="7" />
            <line x1="10" y1="0" x2="10" y2="14" />
        </g>
      )}

      {innerType === 'zip' && (
        <g transform="translate(12, 24)" stroke="#71717a" strokeWidth="2.5">
            <rect x="0" y="0" width="24" height="12" rx="2" />
            <line x1="6" y1="0" x2="6" y2="12" />
            <line x1="12" y1="0" x2="12" y2="12" />
            <line x1="18" y1="0" x2="18" y2="12" />
        </g>
      )}

      {innerType === 'code' && (
        <g transform="translate(15, 27)" stroke="#71717a" strokeWidth="3">
            <path d="M4 0L0 5L4 10" strokeLinecap="round" />
            <path d="M14 0L18 5L14 10" strokeLinecap="round" />
        </g>
      )}

      {innerType === 'lines' && (
        <g transform="translate(14, 26)" stroke="#71717a" strokeWidth="2.5" opacity="0.6">
            <line x1="0" y1="0" x2="20" y2="0" />
            <line x1="0" y1="6" x2="20" y2="6" />
            <line x1="0" y1="12" x2="12" y2="12" />
        </g>
      )}

      {innerType === 'pdf' && (
        <g transform="translate(14, 26)" stroke="#ef4444" strokeWidth="2.5">
            <line x1="0" y1="0" x2="20" y2="0" />
            <line x1="10" y1="0" x2="10" y2="12" />
            <circle cx="10" cy="12" r="3" fill="#ef4444" stroke="none" />
        </g>
      )}

      {/* Format Badge - Enhanced for High Legibility */}
      <g transform={isWideBadge ? "translate(8, 32)" : "translate(22, 34)"}>
        <rect 
            x="0" y="0" 
            width={isWideBadge ? "36" : "24"} 
            height="14" 
            rx="3" 
            fill="#71717a" 
            stroke="white"
            strokeWidth="1.5"
        />
        <text 
            x={isWideBadge ? "18" : "12"} 
            y="10" 
            fill="white" 
            fontSize={isWideBadge ? "7" : "9"} 
            fontWeight="900" 
            textAnchor="middle" 
            style={{ 
                fontFamily: 'system-ui, -apple-system, sans-serif', 
                letterSpacing: '0.2px',
                textTransform: 'uppercase'
            }}
        >
            {label}
        </text>
      </g>
    </svg>
  )
}

export default FileIcon