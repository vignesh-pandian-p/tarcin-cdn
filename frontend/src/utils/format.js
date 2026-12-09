export const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': { label: 'JPEG', extensions: ['.jpg', '.jpeg', '.jpe'] },
    'image/png': { label: 'PNG', extensions: ['.png'] },
    'image/gif': { label: 'GIF', extensions: ['.gif'] },
    'image/webp': { label: 'WebP', extensions: ['.webp'] },
    'image/svg+xml': { label: 'SVG', extensions: ['.svg'] },
    'image/bmp': { label: 'BMP', extensions: ['.bmp'] },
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
    return ALLOWED_IMAGE_TYPES[mimeType]?.label || mimeType?.split('/')[1]?.replace('+xml', '').toUpperCase() || 'IMG'
}
