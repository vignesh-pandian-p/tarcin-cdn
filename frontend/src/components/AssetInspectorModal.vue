<template>
  <Transition name="modal-fade">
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
          <div class="fm-inspector-stage" :class="{ 'fm-checkerboard': category === 'image' }">
            <img
              v-if="category === 'image'"
              :src="getPreviewUrl(image)"
              :alt="image.originalName"
              @load="onImageLoad"
            />
            <video
              v-else-if="category === 'video'"
              :src="getPreviewUrl(image)"
              controls
              preload="metadata"
              style="width:100%; max-height:400px; border-radius:8px; background:#0f172a;"
            ></video>
            <div
              v-else-if="category === 'audio'"
              style="width:100%; display:flex; flex-direction:column; align-items:center; gap:16px; padding:18px;"
            >
              <div style="width:140px; height:110px; border-radius:12px; overflow:hidden; border:1px solid var(--border);">
                <FileTypeCard :mime-type="image.mimeType" :filename="image.originalName" :asset-type="image.assetType" />
              </div>
              <audio :src="getPreviewUrl(image)" controls style="width:100%; max-width:380px;"></audio>
            </div>
            <iframe
              v-else-if="category === 'pdf'"
              :src="getPreviewUrl(image)"
              :title="image.originalName"
              style="width:100%; height:400px; border:none; border-radius:6px; background:#fff;"
            ></iframe>
            <div
              v-else
              style="width:100%; max-width:260px; height:200px; border-radius:12px; overflow:hidden; border:1px solid var(--border);"
            >
              <FileTypeCard :mime-type="image.mimeType" :filename="image.originalName" :asset-type="image.assetType" />
            </div>
          </div>

          <div class="fm-inspector-details">
            <div class="fm-inspector-title">{{ image.originalName }}</div>

            <div class="fm-inspector-meta-grid">
              <div class="fm-inspector-meta-item">
                <span class="fm-inspector-meta-label">{{ category === 'image' ? 'Dimensions' : 'Category' }}</span>
                <span class="fm-inspector-meta-val">
                  {{ category === 'image' ? (dimensions || 'Loading...') : categoryLabel }}
                </span>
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
              <button v-if="category === 'image'" class="fm-btn fm-btn-ghost fm-btn-sm" @click="$emit('copy-text', htmlTag, null, 'HTML <img> tag')">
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
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import {
  ImageIcon, X, Link2, Share2, Code, FileText, ExternalLink, Download,
  RefreshCw, Pencil, FolderInput, Trash2, QrCode
} from 'lucide-vue-next'
import FileTypeCard from './FileTypeCard.vue'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel, getAssetCategory } from '../utils/format'

const props = defineProps({
  image: { type: Object, default: null },
})

defineEmits(['close', 'copy-text', 'open-tab', 'action'])

const dimensions = ref('')
const showQr = ref(false)
const qrDataUrl = ref('')

const category = computed(() => getAssetCategory(props.image))
const categoryLabel = computed(() => ({
  image: 'Image',
  pdf: 'PDF Document',
  document: 'Document',
  video: 'Video',
  audio: 'Audio',
}[category.value] || 'File'))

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
  const safeAlt = String(props.image.originalName || 'image')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  const safeUrl = String(props.image.cdnUrl || '').replace(/"/g, '%22')
  return `<img src="${safeUrl}" alt="${safeAlt}" />`
})

const markdownTag = computed(() => {
  if (!props.image) return ''
  const prefix = category.value === 'image' ? '!' : ''
  return `${prefix}[${props.image.originalName || 'asset'}](${props.image.cdnUrl})`
})

async function toggleQr() {
  showQr.value = !showQr.value
  if (showQr.value && props.image?.cdnUrl && !qrDataUrl.value) {
    try {
      const QRCode = (await import('qrcode')).default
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
