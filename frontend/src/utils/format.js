export const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': { label: 'JPEG', category: 'image', extensions: ['.jpg', '.jpeg', '.jpe'] },
    'image/png': { label: 'PNG', category: 'image', extensions: ['.png'] },
    'image/gif': { label: 'GIF', category: 'image', extensions: ['.gif'] },
    'image/webp': { label: 'WebP', category: 'image', extensions: ['.webp'] },
    'image/svg+xml': { label: 'SVG', category: 'image', extensions: ['.svg'] },
    'image/bmp': { label: 'BMP', category: 'image', extensions: ['.bmp'] },
}

export const ALLOWED_DOCUMENT_TYPES = {
    'application/pdf': { label: 'PDF', category: 'pdf', extensions: ['.pdf'] },
    'text/plain': { label: 'TXT', category: 'document', extensions: ['.txt'] },
    'text/csv': { label: 'CSV', category: 'document', extensions: ['.csv'] },
    'text/markdown': { label: 'MD', category: 'document', extensions: ['.md'] },
    'application/json': { label: 'JSON', category: 'document', extensions: ['.json'] },
    'application/msword': { label: 'DOC', category: 'document', extensions: ['.doc'] },
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { label: 'DOCX', category: 'document', extensions: ['.docx'] },
    'application/vnd.ms-excel': { label: 'XLS', category: 'document', extensions: ['.xls'] },
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { label: 'XLSX', category: 'document', extensions: ['.xlsx'] },
    'application/vnd.ms-powerpoint': { label: 'PPT', category: 'document', extensions: ['.ppt'] },
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': { label: 'PPTX', category: 'document', extensions: ['.pptx'] },
}

export const ALLOWED_MEDIA_TYPES = {
    'video/mp4': { label: 'MP4', category: 'video', extensions: ['.mp4'] },
    'video/webm': { label: 'WebM', category: 'video', extensions: ['.webm'] },
    'video/quicktime': { label: 'MOV', category: 'video', extensions: ['.mov'] },
    'audio/mpeg': { label: 'MP3', category: 'audio', extensions: ['.mp3'] },
    'audio/wav': { label: 'WAV', category: 'audio', extensions: ['.wav'] },
    'audio/ogg': { label: 'OGG', category: 'audio', extensions: ['.ogg'] },
    'audio/mp4': { label: 'M4A', category: 'audio', extensions: ['.m4a'] },
}

export const ALLOWED_FILE_TYPES = {
    ...ALLOWED_IMAGE_TYPES,
    ...ALLOWED_DOCUMENT_TYPES,
    ...ALLOWED_MEDIA_TYPES,
}

export const ACCEPTED_UPLOAD_EXTENSIONS = Object.values(ALLOWED_FILE_TYPES)
    .flatMap((t) => t.extensions)
    .join(',')

export function getFileExtension(name = '') {
    const idx = name.lastIndexOf('.')
    return idx !== -1 ? name.slice(idx).toLowerCase() : ''
}

export function normalizeClientMime(file) {
    const ext = getFileExtension(file?.name || '')
    const mime = String(file?.type || '').toLowerCase()

    if (ext === '.csv' && (mime === 'application/vnd.ms-excel' || mime === 'text/plain' || mime === 'application/octet-stream' || !mime)) {
        return 'text/csv'
    }
    if (ext === '.md' && (mime === 'text/plain' || mime === 'text/x-markdown' || mime === 'application/octet-stream' || !mime)) {
        return 'text/markdown'
    }
    if (ext === '.json' && (mime === 'text/plain' || mime === 'application/octet-stream' || !mime)) {
        return 'application/json'
    }
    if (ext === '.m4a' && (mime === 'audio/x-m4a' || !mime)) {
        return 'audio/mp4'
    }
    if (ext === '.wav' && (mime === 'audio/x-wav' || mime === 'audio/wave')) {
        return 'audio/wav'
    }
    return mime
}

export const CONVERTIBLE_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp']

export function isConvertibleImageMime(mime = '') {
    return CONVERTIBLE_IMAGE_MIMES.includes(String(mime || '').toLowerCase())
}

export function isSupportedUploadFile(file) {
    const mime = normalizeClientMime(file)
    const info = ALLOWED_FILE_TYPES[mime]
    if (!info) return false
    const ext = getFileExtension(file?.name || '')
    return info.extensions.includes(ext)
}

export function getAssetCategory(item) {
    if (item?.assetType) return item.assetType
    const mime = String(item?.mimeType || '').toLowerCase()
    if (ALLOWED_FILE_TYPES[mime]?.category) return ALLOWED_FILE_TYPES[mime].category
    if (mime.startsWith('image/')) return 'image'
    if (mime === 'application/pdf') return 'pdf'
    if (mime.startsWith('video/')) return 'video'
    if (mime.startsWith('audio/')) return 'audio'
    return 'document'
}

export function isImageAsset(item) {
    return getAssetCategory(item) === 'image'
}

export function formatSize(bytes) {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

export function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function getPreviewUrl(image, { thumb = false } = {}) {
    if (!image?.cdnUrl) return ''
    const stamp = image.updatedAt || image.createdAt
    const params = []
    if (stamp) params.push(`v=${new Date(stamp).getTime()}`)
    const isTransformable =
        thumb &&
        image.mimeType?.startsWith('image/') &&
        !image.mimeType.includes('svg') &&
        !image.mimeType.includes('icon')
    if (isTransformable) params.push('thumb=1')
    return params.length ? `${image.cdnUrl}?${params.join('&')}` : image.cdnUrl
}

export function getFormatLabel(mimeType) {
    return ALLOWED_FILE_TYPES[mimeType]?.label || mimeType?.split('/')[1]?.replace('+xml', '').toUpperCase() || 'FILE'
}
