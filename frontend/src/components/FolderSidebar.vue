<template>
  <Transition name="fade">
    <div v-if="open" class="fm-sidebar-backdrop" @click="$emit('close')"></div>
  </Transition>

  <aside class="fm-sidebar" :class="{ open, collapsed }">
    <div class="fm-sidebar-top-row">
      <span v-if="!collapsed" class="fm-sidebar-label" style="padding:0">Workspace</span>
      <button
        class="fm-icon-btn fm-sidebar-collapse-btn"
        @click="$emit('toggle-collapse')"
        :title="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      >
        <PanelLeftOpen v-if="collapsed" :size="16" />
        <PanelLeftClose v-else :size="16" />
      </button>
    </div>

    <div class="fm-sidebar-actions">
      <button
        class="fm-btn fm-btn-primary fm-sidebar-upload-btn"
        @click="$emit('upload')"
        :title="collapsed ? 'Upload Files' : ''"
      >
        <Upload :size="16" />
        <span v-if="!collapsed">Upload Files</span>
      </button>
      <button
        class="fm-btn fm-btn-ghost"
        @click="$emit('new-folder')"
        :title="collapsed ? 'New Folder' : ''"
      >
        <FolderPlus :size="15" />
        <span v-if="!collapsed">New Folder</span>
      </button>
    </div>

    <div class="fm-sidebar-nav">
      <span v-if="!collapsed" class="fm-sidebar-label">Quick Access</span>
      <button
        class="fm-tree-item"
        :class="{ active: !isTrashActive && !isRecentActive && !currentFolderId }"
        @click="$emit('select-folder', null)"
        :title="collapsed ? 'All Files (Root)' : ''"
      >
        <HardDrive :size="15" style="flex-shrink:0" />
        <span v-if="!collapsed" class="fm-tree-label">All Files</span>
      </button>

      <button
        class="fm-tree-item"
        :class="{ active: !isTrashActive && isRecentActive }"
        @click="$emit('open-recent')"
        :title="collapsed ? 'Recent Uploads' : ''"
      >
        <Clock :size="15" style="flex-shrink:0" />
        <span v-if="!collapsed" class="fm-tree-label">Recent</span>
      </button>

      <button
        class="fm-tree-item"
        :class="{ active: isTrashActive }"
        @click="$emit('open-trash')"
        :title="collapsed ? `Trash (${trashCount})` : ''"
      >
        <Trash2 :size="15" style="flex-shrink:0" />
        <span v-if="!collapsed" class="fm-tree-label" style="flex:1">Trash</span>
        <span v-if="!collapsed && trashCount > 0" class="fm-badge">{{ trashCount }}</span>
      </button>

      <template v-if="!collapsed && visibleFolders.length > 0">
        <div class="fm-sidebar-divider"></div>
        <span class="fm-sidebar-label">Directories</span>
        <TransitionGroup name="tree-list" tag="div" style="display:flex; flex-direction:column; gap:2px;">
          <div
            v-for="f in visibleFolders"
            :key="f._id"
            class="fm-tree-row"
            :style="{ paddingLeft: `${8 + f.depth * 14}px` }"
            :class="{ active: !isTrashActive && !isRecentActive && currentFolderId === f._id }"
            @click="$emit('select-folder', f._id)"
          >
            <button
              v-if="f.hasChildren"
              type="button"
              class="fm-tree-chevron"
              :class="{ expanded: isExpanded(f._id) }"
              @click.stop="toggleExpand(f._id)"
              :aria-label="`Toggle ${f.name}`"
            >
              <ChevronRight :size="13" />
            </button>
            <span v-else style="width:18px; flex-shrink:0;"></span>

            <FolderOpen v-if="!isTrashActive && !isRecentActive && currentFolderId === f._id" :size="15" style="flex-shrink:0" />
            <Folder v-else :size="15" style="flex-shrink:0" />
            <span class="fm-tree-label">{{ f.name }}</span>
          </div>
        </TransitionGroup>
      </template>
    </div>

    <div class="fm-sidebar-storage-card" :class="{ compact: collapsed }" :title="collapsed ? `Storage: ${usedLabel} / ${quotaLabel}` : ''">
      <template v-if="collapsed">
        <Database :size="15" style="color:var(--primary)" />
        <div class="fm-quota-bar" style="width:36px">
          <div class="fm-quota-bar-fill" :class="quotaToneClass" :style="{ width: `${quotaPercent}%` }"></div>
        </div>
      </template>
      <template v-else>
        <div class="fm-sidebar-storage-title">Account Storage</div>
        <div class="fm-quota-bar">
          <div class="fm-quota-bar-fill" :class="quotaToneClass" :style="{ width: `${quotaPercent}%` }"></div>
        </div>
        <div class="fm-stat">
          <span class="fm-stat-left"><Database :size="13" /> Used</span>
          <strong>{{ usedLabel }} / {{ quotaLabel }}</strong>
        </div>
        <div class="fm-stat">
          <span class="fm-stat-left"><ImageIcon :size="13" /> Items</span>
          <strong>{{ itemCount }} ({{ totalSizeLabel }})</strong>
        </div>
        <div class="fm-stat">
          <span class="fm-stat-left"><FolderOpen :size="13" /> Directories</span>
          <strong>{{ totalFolders }}</strong>
        </div>
      </template>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import {
  Upload, FolderPlus, HardDrive, Folder, FolderOpen, ImageIcon, Database,
  Trash2, Clock, ChevronRight, PanelLeftClose, PanelLeftOpen
} from 'lucide-vue-next'
import { formatSize } from '../utils/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  collapsed: { type: Boolean, default: false },
  folders: { type: Array, default: () => [] },
  currentFolderId: { type: String, default: null },
  itemCount: { type: Number, default: 0 },
  totalFolders: { type: Number, default: 0 },
  totalSizeLabel: { type: String, default: '0 B' },
  usedBytes: { type: Number, default: 0 },
  quotaBytes: { type: Number, default: 500 * 1024 * 1024 },
  isTrashActive: { type: Boolean, default: false },
  isRecentActive: { type: Boolean, default: false },
  trashCount: { type: Number, default: 0 },
})

defineEmits(['close', 'toggle-collapse', 'upload', 'new-folder', 'select-folder', 'open-recent', 'open-trash'])

const expandedIds = ref(new Set())

function isExpanded(id) {
  return expandedIds.value.has(String(id))
}

function toggleExpand(id) {
  const key = String(id)
  const next = new Set(expandedIds.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedIds.value = next
}

// Automatically expand ancestor folders when navigating deep
watch(
  () => [props.currentFolderId, props.folders],
  ([curId]) => {
    if (!curId || !props.folders.length) return
    const byId = new Map(props.folders.map((f) => [String(f._id), f]))
    const next = new Set(expandedIds.value)
    let cur = byId.get(String(curId))
    const seen = new Set()
    while (cur && !seen.has(String(cur._id))) {
      seen.add(String(cur._id))
      if (cur.parentId) {
        next.add(String(cur.parentId))
        cur = byId.get(String(cur.parentId))
      } else {
        cur = null
      }
    }
    expandedIds.value = next
  },
  { immediate: true }
)

const visibleFolders = computed(() => {
  const byId = new Map(props.folders.map((f) => [String(f._id), f]))
  return props.folders.filter((folder) => {
    let pid = folder.parentId ? String(folder.parentId) : null
    const seen = new Set()
    while (pid && !seen.has(pid)) {
      seen.add(pid)
      if (!expandedIds.value.has(pid)) return false
      pid = byId.get(pid)?.parentId ? String(byId.get(pid).parentId) : null
    }
    return true
  })
})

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
