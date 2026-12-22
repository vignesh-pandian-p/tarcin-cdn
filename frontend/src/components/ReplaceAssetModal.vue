<template>
  <Transition name="modal-fade">
    <div v-if="targetImage" class="fm-modal-overlay" @click.self="$emit('close')">
      <div class="fm-modal fm-modal--wide" style="max-height:90vh; display:flex; flex-direction:column;">
        <div class="fm-modal-titlebar" style="justify-content:space-between">
          <div style="display:flex; align-items:center; gap:10px;">
            <RefreshCw :size="16" />
            <h3>Replace Asset (Keep Same URL)</h3>
          </div>
          <button type="button" class="fm-icon-btn" @click="$emit('close')" aria-label="Close">
            <X :size="15" />
          </button>
        </div>

        <div class="fm-modal-body" style="overflow-y:auto;">
          <div class="fm-replace-current">
            <div class="fm-replace-thumb">
              <img v-if="isTargetImage" :src="getPreviewUrl(targetImage, { thumb: true })" :alt="targetImage.originalName" />
              <FileTypeCard v-else :mime-type="targetImage.mimeType" :filename="targetImage.originalName" :asset-type="targetImage.assetType" compact />
            </div>
            <div class="fm-replace-meta">
              <div class="fm-replace-name" :title="targetImage.originalName">{{ targetImage.originalName }}</div>
              <div class="fm-replace-badges">
                <span class="fm-badge image">
                  {{ isTargetConvertible ? `Source: ${expectedTypeInfo?.label}` : `${expectedTypeInfo?.label || targetImage.mimeType} only` }}
                </span>
                <span>{{ formatSize(targetImage.size || 0) }}</span>
              </div>
            </div>
          </div>

          <div class="fm-replace-url-note" :title="targetImage.cdnUrl">
            <Link2 :size="12" style="flex-shrink:0" />
            <span>URL stays identical: {{ targetImage.cdnUrl }}</span>
          </div>

          <input
            ref="fileInput"
            type="file"
            :accept="expectedAccept"
            class="hidden"
            @change="handleFileSelect"
          />

          <div
            v-if="!selectedFile"
            class="fm-replace-dropzone"
            :class="{ 'drag-over': dragging }"
            @click="triggerPicker"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="handleDrop"
          >
            <Upload :size="22" />
            <div class="fm-replace-dropzone-title">
              {{ isTargetConvertible ? 'Click or drag a PNG, JPEG, or WebP file here' : `Click or drag a ${expectedTypeInfo?.label} file here` }}
            </div>
            <div class="fm-replace-dropzone-sub">
              <template v-if="isTargetConvertible">
                Source is {{ expectedTypeInfo?.label }} — PNG, JPEG, or WebP will auto-convert to {{ expectedTypeInfo?.label }} (max 50 MB)
              </template>
              <template v-else>
                Strict type lock: only {{ expectedTypeInfo?.extensions.join(' / ') }} files up to 50 MB are allowed
              </template>
            </div>
          </div>

          <template v-else>
            <div class="fm-replace-new">
              <div class="fm-replace-thumb">
                <img v-if="isTargetImage" :src="previewUrl" :alt="selectedFile.name" />
                <FileTypeCard v-else :mime-type="targetImage.mimeType" :filename="selectedFile.name" :asset-type="targetImage.assetType" compact />
              </div>
              <div class="fm-replace-meta">
                <div class="fm-replace-name" :title="selectedFile.name">{{ selectedFile.name }}</div>
                <div class="fm-replace-badges">
                  <span>{{ formatSize(targetImage.size || 0) }} → <strong>{{ formatSize(selectedFile.size) }}</strong></span>
                </div>
              </div>
              <button type="button" class="fm-btn fm-btn-ghost fm-btn-sm" @click="triggerPicker" :disabled="loading">Change</button>
            </div>

            <div v-if="willAutoConvert" class="fm-replace-convert-note">
              <RefreshCw :size="12" style="flex-shrink:0" />
              <span>
                Will convert <strong>{{ selectedFileLabel }}</strong> → <strong>{{ expectedTypeInfo?.label }}</strong> internally to keep your CDN URL working{{ targetMime === 'image/jpeg' ? ' (transparent areas become white)' : '' }}.
              </span>
            </div>
          </template>

          <label class="fm-replace-checkbox">
            <input type="checkbox" v-model="keepOriginalName" :disabled="loading" />
            <span>Keep current display name (<strong>{{ targetImage.originalName }}</strong>)</span>
          </label>

          <p v-if="localError || serverError" class="fm-modal-error">
            <AlertCircle :size="13" /> {{ localError || serverError }}
          </p>

          <!-- Version History -->
          <div class="fm-versions-box">
            <div class="fm-versions-head">
              <span style="display:inline-flex; align-items:center; gap:6px;">
                <History :size="13" /> Previous Versions ({{ versions.length }})
              </span>
              <span v-if="versionsLoading" style="font-size:11px; color:var(--text-muted)">Loading...</span>
            </div>

            <div v-if="!versionsLoading && versions.length === 0" class="fm-versions-empty">
              No archived versions yet. Replacing this file automatically saves the current version here.
            </div>

            <div v-else class="fm-versions-list">
              <div v-for="v in versions" :key="v._id" class="fm-version-row">
                <div class="fm-version-badge">v{{ v.versionNumber }}</div>
                <div class="fm-version-info">
                  <div class="fm-version-name" :title="v.originalName">{{ v.originalName }}</div>
                  <div class="fm-version-sub">{{ formatSize(v.size) }} · {{ formatDate(v.createdAt) }}</div>
                </div>
                <div style="display:flex; gap:4px;">
                  <button
                    type="button"
                    class="fm-btn fm-btn-ghost fm-btn-sm"
                    :disabled="versionBusyId === v._id || loading"
                    @click="restoreVersion(v)"
                    title="Restore this version to live CDN URL"
                  >
                    <RotateCcw :size="11" /> Restore
                  </button>
                  <button
                    type="button"
                    class="fm-icon-btn danger"
                    :disabled="versionBusyId === v._id || loading"
                    @click="deleteVersion(v)"
                    title="Remove archived version"
                  >
                    <Trash2 :size="12" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="$emit('close')" :disabled="loading">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submit" :disabled="loading || !selectedFile">
            <Loader2 v-if="loading" :size="13" class="spin" /> {{ willAutoConvert ? `Convert to ${expectedTypeInfo?.label} & Replace` : 'Replace Asset' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { RefreshCw, Link2, Upload, AlertCircle, Loader2, History, RotateCcw, Trash2, X } from 'lucide-vue-next'
import FileTypeCard from './FileTypeCard.vue'
import api from '../api/axios'
import { useToastStore } from '../stores/toast'
import { useAuthStore } from '../stores/auth'
import {
  ALLOWED_FILE_TYPES, CONVERTIBLE_IMAGE_MIMES, isConvertibleImageMime,
  normalizeClientMime, getFileExtension, isImageAsset, formatSize, formatDate, getPreviewUrl
} from '../utils/format'

const props = defineProps({
  targetImage: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  serverError: { type: String, default: '' },
})

const emit = defineEmits(['close', 'submit', 'version-restored'])

const toastStore = useToastStore()
const authStore = useAuthStore()

const fileInput = ref(null)
const dragging = ref(false)
const selectedFile = ref(null)
const previewUrl = ref('')
const keepOriginalName = ref(true)
const localError = ref('')

const versions = ref([])
const versionsLoading = ref(false)
const versionBusyId = ref(null)

const targetMime = computed(() =>
  props.targetImage ? normalizeClientMime({ name: props.targetImage.originalName || '', type: props.targetImage.mimeType || '' }) : ''
)
const expectedTypeInfo = computed(() => ALLOWED_FILE_TYPES[targetMime.value] || null)
const isTargetConvertible = computed(() => isConvertibleImageMime(targetMime.value))
const expectedAccept = computed(() => {
  if (isTargetConvertible.value) {
    const exts = CONVERTIBLE_IMAGE_MIMES.flatMap((m) => ALLOWED_FILE_TYPES[m]?.extensions || [])
    return [...CONVERTIBLE_IMAGE_MIMES, ...exts].join(',')
  }
  const exts = expectedTypeInfo.value?.extensions?.join(',') || ''
  return [targetMime.value, exts].filter(Boolean).join(',')
})
const isTargetImage = computed(() => isImageAsset(props.targetImage))
const selectedFileMime = computed(() => (selectedFile.value ? normalizeClientMime(selectedFile.value) : ''))
const selectedFileLabel = computed(() => ALLOWED_FILE_TYPES[selectedFileMime.value]?.label || selectedFileMime.value)
const willAutoConvert = computed(() =>
  Boolean(selectedFile.value && isTargetConvertible.value && selectedFileMime.value && selectedFileMime.value !== targetMime.value)
)

function revokePreview() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
}

function resetState() {
  revokePreview()
  if (fileInput.value) fileInput.value.value = ''
  dragging.value = false
  selectedFile.value = null
  keepOriginalName.value = true
  localError.value = ''
}

async function fetchVersions(imageId) {
  if (!imageId) {
    versions.value = []
    return
  }
  versionsLoading.value = true
  try {
    const { data } = await api.get(`/images/${imageId}/versions`)
    versions.value = data.versions || []
  } catch {
    versions.value = []
  } finally {
    versionsLoading.value = false
  }
}

watch(
  () => props.targetImage?._id,
  (newId) => {
    resetState()
    fetchVersions(newId)
  }
)

onUnmounted(revokePreview)

function triggerPicker() {
  fileInput.value?.click()
}

function validateFile(file, target) {
  const expectedMime = normalizeClientMime({ name: target?.originalName || '', type: target?.mimeType || '' })
  const typeInfo = ALLOWED_FILE_TYPES[expectedMime]
  if (!typeInfo) return `Unsupported target asset type: ${expectedMime || 'unknown'}`

  const incomingMime = normalizeClientMime(file)
  const incomingInfo = ALLOWED_FILE_TYPES[incomingMime]
  const sameType = incomingMime === expectedMime
  const canAutoConvert = isConvertibleImageMime(expectedMime) && isConvertibleImageMime(incomingMime)

  if (!sameType && !canAutoConvert) {
    const receivedLabel = incomingInfo?.label || incomingMime || 'unknown type'
    return `File type mismatch: this asset is ${typeInfo.label} (${expectedMime}) and cannot be replaced with ${receivedLabel}.`
  }

  const ext = getFileExtension(file.name)
  if (!incomingInfo?.extensions?.includes(ext)) {
    return `Invalid extension: expected ${incomingInfo?.extensions?.join(' or ') || typeInfo.extensions.join(' or ')} for ${incomingInfo?.label || typeInfo.label} files.`
  }

  if (file.size > 50 * 1024 * 1024) {
    return 'File too large. Maximum size is 50 MB.'
  }
  return ''
}

function setFile(file) {
  if (!file || !props.targetImage) return
  const err = validateFile(file, props.targetImage)
  if (err) {
    localError.value = err
    return
  }
  revokePreview()
  localError.value = ''
  selectedFile.value = file
  previewUrl.value = isTargetImage.value ? URL.createObjectURL(file) : ''
}

function handleFileSelect(e) {
  const file = e.target.files?.[0]
  if (file) setFile(file)
  e.target.value = ''
}

function handleDrop(e) {
  dragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) setFile(file)
}

function submit() {
  if (!selectedFile.value || !props.targetImage) return
  emit('submit', {
    imageId: props.targetImage._id,
    file: selectedFile.value,
    keepOriginalName: keepOriginalName.value,
  })
}

async function restoreVersion(ver) {
  if (!props.targetImage) return
  versionBusyId.value = ver._id
  try {
    const { data } = await api.post(`/images/${props.targetImage._id}/versions/${ver._id}/restore`)
    toastStore.success(`Restored version v${ver.versionNumber}`)
    emit('version-restored', data.image)
    await fetchVersions(props.targetImage._id)
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Failed to restore version')
  } finally {
    versionBusyId.value = null
  }
}

async function deleteVersion(ver) {
  if (!props.targetImage) return
  versionBusyId.value = ver._id
  try {
    const { data } = await api.delete(`/images/${props.targetImage._id}/versions/${ver._id}`)
    versions.value = versions.value.filter((v) => v._id !== ver._id)
    if (data?.quota) authStore.updateQuota(data.quota)
    toastStore.success(`Removed version v${ver.versionNumber}`)
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Failed to delete version')
  } finally {
    versionBusyId.value = null
  }
}
</script>
