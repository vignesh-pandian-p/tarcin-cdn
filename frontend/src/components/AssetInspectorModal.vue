<template>
  <div v-if="image" class="fm-modal-overlay" @click.self="$emit('close')">
    <div class="fm-modal fm-modal--inspector">
      <div class="fm-modal-titlebar">
        <ImageIcon :size="16" />
        <h3 style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Asset Inspector</h3>
        <button class="fm-icon-btn" @click="$emit('close')" aria-label="Close inspector">
          <X :size="15" />
        </button>
      </div>

      <div class="fm-inspector-layout">
        <div class="fm-inspector-stage fm-checkerboard">
          <img :src="getPreviewUrl(image)" :alt="image.originalName" @load="onImageLoad" />
        </div>

        <div class="fm-inspector-details">
          <div class="fm-inspector-title">{{ image.originalName }}</div>

          <div class="fm-inspector-meta-grid">
            <div class="fm-inspector-meta-item">
              <span class="fm-inspector-meta-label">Dimensions</span>
              <span class="fm-inspector-meta-val">{{ dimensions || 'Loading...' }}</span>
            </div>
            <div class="fm-inspector-meta-item">
              <span class="fm-inspector-meta-label">File Size</span>
              <span class="fm-inspector-meta-val">{{ formatSize(image.size) }}</span>
            </div>
            <div class="fm-inspector-meta-item">
              <span class="fm-inspector-meta-label">Format</span>
              <span class="fm-inspector-meta-val">{{ getFormatLabel(image.mimeType) }}</span>
            </div>
            <div class="fm-inspector-meta-item">
              <span class="fm-inspector-meta-label">Last Updated</span>
              <span class="fm-inspector-meta-val">{{ formatDate(image.updatedAt || image.createdAt) }}</span>
            </div>
          </div>

          <div class="fm-inspector-url-box">{{ image.cdnUrl }}</div>

          <div class="fm-inspector-copy-group">
            <button class="fm-copy-url-btn" @click="$emit('copy-text', image.cdnUrl, image._id, 'CDN URL')">
              <Link2 :size="12" /> Copy URL
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('copy-text', sharePageUrl, null, 'Share link')">
              <Share2 :size="12" /> Share Page
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('copy-text', htmlTag, null, 'HTML <img> tag')">
              <Code :size="12" /> &lt;img&gt;
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('copy-text', markdownTag, null, 'Markdown')">
              <FileText :size="12" /> Markdown
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="toggleQr">
              <QrCode :size="12" /> {{ showQr ? 'Hide QR' : 'QR Code' }}
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('open-tab', image.cdnUrl)">
              <ExternalLink :size="12" /> Open
            </button>
            <a class="fm-btn fm-btn-ghost fm-btn-sm" :href="getPreviewUrl(image)" :download="image.originalName" style="text-decoration:none">
              <Download :size="12" /> Download
            </a>
          </div>

          <div v-if="showQr && qrDataUrl" class="fm-qr-box">
            <img :src="qrDataUrl" alt="QR Code for CDN URL" class="fm-qr-img" />
            <div style="font-size:11.5px; color:var(--text-muted); line-height:1.4;">
              Scan to open the direct CDN URL on mobile.
            </div>
          </div>

          <div class="fm-inspector-actions">
            <button class="fm-btn fm-btn-primary fm-btn-sm" @click="$emit('action', 'replace', image)">
              <RefreshCw :size="12" /> Replace (Same URL)
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('action', 'rename', image)">
              <Pencil :size="12" /> Rename
            </button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('action', 'move', image)">
              <FolderInput :size="12" /> Move
            </button>
            <button class="fm-btn fm-btn-danger fm-btn-sm" @click="$emit('action', 'delete', image)">
              <Trash2 :size="12" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import QRCode from 'qrcode'
import {
  ImageIcon, X, Link2, Share2, Code, FileText, ExternalLink, Download,
  RefreshCw, Pencil, FolderInput, Trash2, QrCode
} from 'lucide-vue-next'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel } from '../utils/format'

const props = defineProps({
  image: { type: Object, default: null },
})

defineEmits(['close', 'copy-text', 'open-tab', 'action'])

const dimensions = ref('')
const showQr = ref(false)
const qrDataUrl = ref('')

watch(() => props.image?._id, () => {
  dimensions.value = ''
  showQr.value = false
  qrDataUrl.value = ''
})

function onImageLoad(e) {
  const el = e.target
  if (el?.naturalWidth && el?.naturalHeight) {
    dimensions.value = `${el.naturalWidth} × ${el.naturalHeight} px`
  }
}

const sharePageUrl = computed(() => {
  if (!props.image?._id) return ''
  return `${window.location.origin}/view/${props.image._id}`
})

const htmlTag = computed(() => {
  if (!props.image) return ''
  const safeAlt = (props.image.originalName || 'image').replace(/"/g, '&quot;')
  return `<img src="${props.image.cdnUrl}" alt="${safeAlt}" />`
})

const markdownTag = computed(() => {
  if (!props.image) return ''
  return `![${props.image.originalName || 'image'}](${props.image.cdnUrl})`
})

async function toggleQr() {
  showQr.value = !showQr.value
  if (showQr.value && props.image?.cdnUrl && !qrDataUrl.value) {
    try {
      qrDataUrl.value = await QRCode.toDataURL(props.image.cdnUrl, {
        width: 160,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      })
    } catch {
      showQr.value = false
    }
  }
}
</script>
