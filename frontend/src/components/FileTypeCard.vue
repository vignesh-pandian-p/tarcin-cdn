<template>
  <div class="file-type-stage" :style="{ background: palette.bg }">
    <div class="file-type-icon-box" :style="{ background: palette.pillBg, color: palette.accent, borderColor: palette.border }">
      <FileText v-if="category === 'pdf'" :size="compact ? 22 : 28" />
      <Film v-else-if="category === 'video'" :size="compact ? 22 : 28" />
      <Music v-else-if="category === 'audio'" :size="compact ? 22 : 28" />
      <FileSpreadsheet v-else-if="isSheet" :size="compact ? 22 : 28" />
      <FileCode v-else-if="isCodeLike" :size="compact ? 22 : 28" />
      <File v-else :size="compact ? 22 : 28" />
    </div>
    <span v-if="!compact" class="file-type-pill" :style="{ color: palette.accent, background: palette.pillBg, borderColor: palette.border }">
      {{ label }}
    </span>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { FileText, Film, Music, FileSpreadsheet, FileCode, File } from 'lucide-vue-next'
import { getAssetCategory, getFileExtension, getFormatLabel } from '../utils/format'

const props = defineProps({
  mimeType: { type: String, default: '' },
  filename: { type: String, default: '' },
  assetType: { type: String, default: '' },
  compact: { type: Boolean, default: false },
})

const category = computed(() => getAssetCategory({ mimeType: props.mimeType, assetType: props.assetType }))
const ext = computed(() => getFileExtension(props.filename))
const label = computed(() => getFormatLabel(props.mimeType))

const isSheet = computed(() => ['.csv', '.xls', '.xlsx'].includes(ext.value) || props.mimeType.includes('spreadsheet') || props.mimeType === 'text/csv')
const isCodeLike = computed(() => ['.json', '.md', '.txt'].includes(ext.value) || props.mimeType === 'application/json')

const palette = computed(() => {
  if (category.value === 'pdf') {
    return { bg: '#fef2f2', pillBg: '#fee2e2', accent: '#dc2626', border: '#fecaca' }
  }
  if (category.value === 'video') {
    return { bg: '#f5f3ff', pillBg: '#ede9fe', accent: '#7c3aed', border: '#ddd6fe' }
  }
  if (category.value === 'audio') {
    return { bg: '#fdf2f8', pillBg: '#fce7f3', accent: '#db2777', border: '#fbcfe8' }
  }
  if (isSheet.value) {
    return { bg: '#f0fdf4', pillBg: '#dcfce7', accent: '#15803d', border: '#bbf7d0' }
  }
  if (['.ppt', '.pptx'].includes(ext.value) || props.mimeType.includes('presentation')) {
    return { bg: '#fff7ed', pillBg: '#ffedd5', accent: '#c2410c', border: '#fed7aa' }
  }
  if (isCodeLike.value) {
    return { bg: '#f8fafc', pillBg: '#e2e8f0', accent: '#334155', border: '#cbd5e1' }
  }
  return { bg: '#eff6ff', pillBg: '#dbeafe', accent: '#1d4ed8', border: '#bfdbfe' }
})
</script>
