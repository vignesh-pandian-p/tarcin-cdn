<template>
  <div class="admin-app">
    <header class="app-topbar">
      <div class="app-topbar-left">
        <div class="app-topbar-brand" @click="router.push('/')">
          <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" class="app-topbar-logo" />
          <span>TarcinCDN</span>
        </div>
        <span class="admin-badge">Shared Asset</span>
      </div>
      <div v-if="image" class="app-topbar-right">
        <button class="fm-copy-url-btn" @click="copyUrl">
          <Check v-if="copied" :size="13" />
          <Link2 v-else :size="13" />
          {{ copied ? 'Copied!' : 'Copy CDN URL' }}
        </button>
        <a class="fm-btn fm-btn-primary fm-btn-sm" :href="getPreviewUrl(image)" :download="image.originalName" style="text-decoration:none">
          <Download :size="13" /> Download
        </a>
      </div>
    </header>

    <main class="admin-body" style="max-width:980px;">
      <div v-if="loading" class="fm-empty" style="min-height:360px;">
        <Loader2 :size="28" class="spin" />
        <p class="fm-empty-title">Loading asset...</p>
      </div>

      <div v-else-if="error" class="fm-empty" style="min-height:360px;">
        <div class="fm-empty-icon"><AlertCircle :size="28" /></div>
        <p class="fm-empty-title">Asset unavailable</p>
        <p class="fm-empty-sub">{{ error }}</p>
      </div>

      <div v-else-if="image" style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow);">
        <div style="padding:16px 22px; border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
          <div>
            <h1 style="font-size:17px; color:var(--text);">{{ image.originalName }}</h1>
            <div style="font-size:12.5px; color:var(--text-muted); margin-top:3px; display:flex; gap:10px; flex-wrap:wrap;">
              <span class="fm-badge image">{{ getFormatLabel(image.mimeType) }}</span>
              <span>{{ formatSize(image.size) }}</span>
              <span>Updated {{ formatDate(image.updatedAt || image.createdAt) }}</span>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="QR Code" style="width:58px; height:58px; border:1px solid var(--border); border-radius:6px; padding:2px; background:#fff;" />
          </div>
        </div>

        <div :class="{ 'fm-checkerboard': category === 'image' }" style="padding:28px; display:flex; align-items:center; justify-content:center; min-height:340px;">
          <img
            v-if="category === 'image'"
            :src="getPreviewUrl(image)"
            :alt="image.originalName"
            style="max-width:100%; max-height:70vh; object-fit:contain; border-radius:8px; box-shadow:var(--shadow);"
          />
          <video
            v-else-if="category === 'video'"
            :src="getPreviewUrl(image)"
            controls
            preload="metadata"
            style="max-width:100%; max-height:70vh; border-radius:8px; background:#0f172a;"
          ></video>
          <div v-else-if="category === 'audio'" style="width:100%; max-width:420px; display:flex; flex-direction:column; align-items:center; gap:16px;">
            <div style="width:160px; height:120px; border-radius:12px; overflow:hidden; border:1px solid var(--border);">
              <FileTypeCard :mime-type="image.mimeType" :filename="image.originalName" :asset-type="image.assetType" />
            </div>
            <audio :src="getPreviewUrl(image)" controls style="width:100%;"></audio>
          </div>
          <iframe
            v-else-if="category === 'pdf'"
            :src="getPreviewUrl(image)"
            :title="image.originalName"
            style="width:100%; height:70vh; border:none; border-radius:8px; background:#fff;"
          ></iframe>
          <div v-else style="width:240px; height:180px; border-radius:12px; overflow:hidden; border:1px solid var(--border);">
            <FileTypeCard :mime-type="image.mimeType" :filename="image.originalName" :asset-type="image.assetType" />
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api/axios'
import { useToastStore } from '../stores/toast'
import FileTypeCard from '../components/FileTypeCard.vue'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel, getAssetCategory } from '../utils/format'
import { Link2, Check, Download, Loader2, AlertCircle } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

const image = ref(null)
const loading = ref(true)
const error = ref('')
const copied = ref(false)
const qrDataUrl = ref('')
const category = computed(() => getAssetCategory(image.value))

function copyUrl() {
  if (!image.value?.cdnUrl) return
  navigator.clipboard.writeText(image.value.cdnUrl).then(() => {
    copied.value = true
    toastStore.success('Copied CDN URL')
    setTimeout(() => (copied.value = false), 2200)
  })
}

onMounted(async () => {
  try {
    const { data } = await api.get(`/images/public/${route.params.id}`)
    image.value = data.image
    if (data.image?.cdnUrl) {
      const QRCode = (await import('qrcode')).default
      qrDataUrl.value = await QRCode.toDataURL(data.image.cdnUrl, { width: 140, margin: 1 })
    }
  } catch (err) {
    error.value = err.response?.data?.message || 'This asset does not exist or has been removed.'
  } finally {
    loading.value = false
  }
})
</script>
