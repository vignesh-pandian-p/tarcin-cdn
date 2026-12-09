<template>
  <div v-if="open" class="fm-sidebar-backdrop" @click="$emit('close')"></div>

  <aside class="fm-sidebar" :class="{ open }">
    <div class="fm-sidebar-actions">
      <button class="fm-btn fm-btn-primary fm-sidebar-upload-btn" @click="$emit('upload')">
        <Upload :size="16" /> Upload Images
      </button>
      <button class="fm-btn fm-btn-ghost" @click="$emit('new-folder')">
        <FolderPlus :size="15" /> New Folder
      </button>
    </div>

    <div class="fm-sidebar-nav">
      <span class="fm-sidebar-label">Directories</span>
      <button
        class="fm-tree-item"
        :class="{ active: !currentFolderId }"
        @click="$emit('select-folder', null)"
      >
        <HardDrive :size="15" /> Root
      </button>
      <button
        v-for="f in folders"
        :key="f._id"
        class="fm-tree-item"
        :style="{ paddingLeft: `${18 + f.depth * 14}px` }"
        :class="{ active: currentFolderId === f._id }"
        @click="$emit('select-folder', f._id)"
      >
        <FolderOpen v-if="currentFolderId === f._id" :size="15" />
        <Folder v-else :size="15" />
        <span style="overflow:hidden; text-overflow:ellipsis">{{ f.name }}</span>
      </button>

      <div style="height:1px; background:var(--border); margin:8px 6px;"></div>
      <button
        class="fm-tree-item"
        :class="{ active: isTrashActive }"
        @click="$emit('open-trash')"
      >
        <Trash2 :size="15" />
        <span style="flex:1">Trash</span>
        <span v-if="trashCount > 0" class="fm-badge">{{ trashCount }}</span>
      </button>
    </div>

    <div class="fm-sidebar-storage-card">
      <div class="fm-sidebar-storage-title">Account Storage</div>
      <div class="fm-quota-bar">
        <div
          class="fm-quota-bar-fill"
          :class="quotaToneClass"
          :style="{ width: `${quotaPercent}%` }"
        ></div>
      </div>
      <div class="fm-stat">
        <span class="fm-stat-left"><Database :size="13" /> Used</span>
        <strong>{{ usedLabel }} / {{ quotaLabel }}</strong>
      </div>
      <div class="fm-stat">
        <span class="fm-stat-left"><ImageIcon :size="13" /> Folder Items</span>
        <strong>{{ itemCount }} ({{ totalSizeLabel }})</strong>
      </div>
      <div class="fm-stat">
        <span class="fm-stat-left"><FolderOpen :size="13" /> Directories</span>
        <strong>{{ totalFolders }}</strong>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { Upload, FolderPlus, HardDrive, Folder, FolderOpen, ImageIcon, Database, Trash2 } from 'lucide-vue-next'
import { formatSize } from '../utils/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  folders: { type: Array, default: () => [] },
  currentFolderId: { type: String, default: null },
  itemCount: { type: Number, default: 0 },
  totalFolders: { type: Number, default: 0 },
  totalSizeLabel: { type: String, default: '0 B' },
  usedBytes: { type: Number, default: 0 },
  quotaBytes: { type: Number, default: 500 * 1024 * 1024 },
  isTrashActive: { type: Boolean, default: false },
  trashCount: { type: Number, default: 0 },
})

defineEmits(['close', 'upload', 'new-folder', 'select-folder', 'open-trash'])

const quotaPercent = computed(() => {
  if (!props.quotaBytes) return 0
  return Math.min(100, Math.round((props.usedBytes / props.quotaBytes) * 100))
})

const quotaToneClass = computed(() => {
  if (quotaPercent.value >= 95) return 'danger'
  if (quotaPercent.value >= 80) return 'warn'
  return ''
})

const usedLabel = computed(() => formatSize(props.usedBytes))
const quotaLabel = computed(() => formatSize(props.quotaBytes))
</script>
