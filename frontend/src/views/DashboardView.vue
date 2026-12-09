<template>
  <div class="fm-app">
    <AppTopbar
      :show-menu-toggle="true"
      :show-search="true"
      :show-tokens="true"
      v-model:search="searchQuery"
      search-placeholder="Search folders & assets..."
      @toggle-menu="mobileSidebarOpen = !mobileSidebarOpen"
      @navigate-home="goToFolder(null)"
      @navigate-admin="router.push('/admin')"
      @open-tokens="tokensModalOpen = true"
      @logout="handleLogout"
    />

    <div class="fm-body">
      <FolderSidebar
        :open="mobileSidebarOpen"
        :folders="explorerStore.flattenedFolders"
        :current-folder-id="explorerStore.currentFolderId"
        :item-count="explorerStore.images.length + explorerStore.folders.length"
        :total-folders="explorerStore.allFolders.length"
        :total-size-label="totalSizeLabel"
        :used-bytes="authStore.user?.usedBytes || 0"
        :quota-bytes="authStore.user?.quotaBytes || 524288000"
        :trash-count="trashStore.count"
        @close="mobileSidebarOpen = false"
        @upload="triggerUpload"
        @new-folder="openNewFolder"
        @select-folder="goToFolder"
        @open-trash="router.push('/trash')"
      />

      <!-- ===== Main Workspace ===== -->
      <main class="fm-main">
        <!-- Unified Workspace Toolbar -->
        <div class="fm-workspace-bar">
          <div class="fm-workspace-left">
            <nav class="fm-breadcrumb" aria-label="Breadcrumb">
              <button class="fm-crumb" :class="{ active: !explorerStore.currentFolderId }" @click="goToFolder(null)">
                <HardDrive :size="14" /> Root
              </button>
              <template v-for="(crumb, i) in explorerStore.breadcrumb" :key="crumb._id">
                <ChevronRight :size="14" class="fm-crumb-sep" />
                <button
                  class="fm-crumb"
                  :class="{ active: i === explorerStore.breadcrumb.length - 1 }"
                  @click="goToFolder(crumb._id)"
                >
                  {{ crumb.name }}
                </button>
              </template>
            </nav>

            <span class="fm-summary-chip">
              {{ sortedFolders.length + sortedImages.length }} item{{ sortedFolders.length + sortedImages.length === 1 ? '' : 's' }} · {{ totalSizeLabel }}
            </span>
          </div>

          <div class="fm-workspace-controls">
            <!-- Mobile Search (shown when topbar search is hidden on <768px) -->
            <div class="fm-search-wrap fm-mobile-only-search">
              <Search :size="14" class="fm-search-icon" />
              <input
                v-model="searchQuery"
                type="text"
                class="fm-search-input"
                placeholder="Search..."
                aria-label="Search folders and assets"
              />
              <button v-if="searchQuery" class="fm-search-clear" @click="searchQuery = ''" aria-label="Clear search">
                <X :size="13" />
              </button>
            </div>

            <!-- Type Filter Pills -->
            <div class="fm-filter-pills" role="group" aria-label="Filter by image type">
              <button
                v-for="pill in typeFilterOptions"
                :key="pill.value"
                class="fm-filter-pill"
                :class="{ active: typeFilter === pill.value }"
                @click="typeFilter = pill.value"
              >
                {{ pill.label }}
              </button>
            </div>

            <!-- Sort -->
            <div class="fm-sort-wrap">
              <ArrowUpDown :size="13" class="fm-sort-icon" />
              <select v-model="sortBy" class="fm-sort-select" aria-label="Sort items by">
                <option value="name">Name</option>
                <option value="date">Modified</option>
                <option value="size">Size</option>
                <option value="type">Type</option>
              </select>
              <button class="fm-sort-dir-btn" @click="toggleSortDir" :title="sortDir === 'asc' ? 'Ascending' : 'Descending'">
                <ArrowUp v-if="sortDir === 'asc'" :size="13" />
                <ArrowDown v-else :size="13" />
              </button>
            </div>

            <!-- Select All -->
            <button
              v-if="sortedImages.length > 0"
              class="fm-btn fm-btn-ghost fm-btn-sm"
              @click="toggleSelectAll"
            >
              <CheckSquare :size="13" />
              {{ allImagesSelected ? 'Deselect' : 'Select All' }}
            </button>

            <!-- 3-Mode Segmented View Switcher -->
            <div class="fm-segmented" role="group" aria-label="View mode">
              <button class="fm-seg-btn" :class="{ active: viewMode === 'grid' }" @click="viewMode = 'grid'" title="Grid View">
                <LayoutGrid :size="14" /> Grid
              </button>
              <button class="fm-seg-btn" :class="{ active: viewMode === 'compact' }" @click="viewMode = 'compact'" title="Compact View">
                <Grid3x3 :size="14" /> Compact
              </button>
              <button class="fm-seg-btn" :class="{ active: viewMode === 'table' }" @click="viewMode = 'table'" title="Table View">
                <Table2 :size="14" /> Table
              </button>
            </div>
          </div>
        </div>

        <!-- Upload Progress Bar -->
        <div v-if="uploading" class="fm-upload-bar">
          <Loader2 :size="14" class="spin" />
          <span>Uploading {{ uploadLabel }} ({{ uploadPercent }}%)</span>
          <div class="fm-upload-bar-track">
            <div class="fm-upload-bar-fill" :style="{ width: `${uploadPercent}%` }"></div>
          </div>
        </div>

        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="handleUpload" />

        <!-- Workspace Content -->
        <div
          class="fm-content"
          @dragover.prevent="handleWorkspaceDragOver"
          @dragleave.prevent="handleWorkspaceDragLeave"
          @drop.prevent="handleDrop"
        >
          <!-- Drag & Drop Overlay -->
          <div v-if="isDragging" class="fm-drop-overlay">
            <Upload :size="32" />
            <div class="fm-drop-overlay-title">Drop images here to upload</div>
            <span style="font-size:13px">PNG, JPEG, WebP, GIF, SVG, BMP up to 20 MB</span>
          </div>

          <!-- Loading Skeletons -->
          <div v-else-if="explorerStore.loading" class="fm-skeletons">
            <div v-for="i in 8" :key="i" class="fm-skeleton"></div>
          </div>

          <!-- Empty Folder -->
          <div v-else-if="explorerStore.isEmpty" class="fm-empty">
            <img src="/cloud-empty.png" alt="Empty folder" style="width:120px; height:auto; object-fit:contain;" />
            <p class="fm-empty-title">This folder is empty</p>
            <p class="fm-empty-sub">Drag and drop images anywhere here, or click below to upload your first asset.</p>
            <div style="display:flex; gap:8px; margin-top:4px;">
              <button class="fm-btn fm-btn-primary fm-btn-sm" @click="triggerUpload">
                <Upload :size="13" /> Upload Images
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="openNewFolder">
                <FolderPlus :size="13" /> New Folder
              </button>
            </div>
          </div>

          <!-- No Filter Matches -->
          <div v-else-if="sortedFolders.length === 0 && sortedImages.length === 0" class="fm-empty">
            <div class="fm-empty-icon"><Search :size="28" /></div>
            <p class="fm-empty-title">No matching assets</p>
            <p class="fm-empty-sub">Try adjusting your search query or image format filter.</p>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="clearFilters">Clear Filters</button>
          </div>

          <!-- ===== GRID / COMPACT VIEW ===== -->
          <template v-else-if="viewMode === 'grid' || viewMode === 'compact'">
            <!-- Folders Section -->
            <section v-if="sortedFolders.length > 0" class="fm-section">
              <div class="fm-section-header">
                <span class="fm-section-title">Folders ({{ sortedFolders.length }})</span>
              </div>
              <div class="fm-folders-grid">
                <div
                  v-for="folder in sortedFolders"
                  :key="folder._id"
                  class="fm-folder-card"
                  @click="goToFolder(folder._id)"
                >
                  <FolderIcon :size="22" />
                  <span class="fm-folder-card-name" :title="folder.name">{{ folder.name }}</span>
                  <div class="fm-folder-card-actions">
                    <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)" title="Rename Folder">
                      <Pencil :size="12" />
                    </button>
                    <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)" title="Delete Folder">
                      <Trash2 :size="12" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <!-- Assets Section -->
            <section v-if="sortedImages.length > 0" class="fm-section">
              <div class="fm-section-header">
                <span class="fm-section-title">Assets ({{ sortedImages.length }})</span>
              </div>
              <div class="fm-assets-grid" :class="{ 'fm-assets-grid--compact': viewMode === 'compact' }">
                <AssetCard
                  v-for="image in sortedImages"
                  :key="image._id"
                  :image="image"
                  :selected="isSelected(image._id)"
                  :copied="copiedId === image._id"
                  @inspect="openInspector"
                  @toggle-select="toggleSelect"
                  @copy="(img) => copyAssetText(img.cdnUrl, img._id, 'CDN URL')"
                  @replace="openReplaceImage"
                  @rename="openRenameImage"
                  @move="openMoveImage"
                  @delete="confirmDeleteImage"
                />
              </div>
            </section>
          </template>

          <!-- ===== TABLE VIEW ===== -->
          <div v-else class="fm-list">
            <table class="fm-table">
              <thead>
                <tr>
                  <th style="width:36px">
                    <input
                      v-if="sortedImages.length > 0"
                      type="checkbox"
                      class="fm-select-check"
                      :checked="allImagesSelected"
                      @change="toggleSelectAll"
                      aria-label="Select all images"
                    />
                  </th>
                  <th @click="setSortBy('name')" class="fm-th-sortable">Name <span v-if="sortBy==='name'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th>Format</th>
                  <th @click="setSortBy('size')" class="fm-th-sortable">Size <span v-if="sortBy==='size'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th @click="setSortBy('date')" class="fm-th-sortable">Modified <span v-if="sortBy==='date'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th>CDN URL</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="folder in sortedFolders" :key="folder._id" class="fm-table-row" @click="goToFolder(folder._id)">
                  <td></td>
                  <td class="fm-name-cell">
                    <FolderIcon :size="18" />
                    {{ folder.name }}
                  </td>
                  <td><span class="fm-badge">Folder</span></td>
                  <td>—</td>
                  <td>{{ formatDate(folder.createdAt) }}</td>
                  <td>—</td>
                  <td class="fm-actions-cell">
                    <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)" title="Rename"><Pencil :size="13" /></button>
                    <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)" title="Delete"><Trash2 :size="13" /></button>
                  </td>
                </tr>
                <tr
                  v-for="image in sortedImages"
                  :key="image._id"
                  class="fm-table-row"
                  :class="{ selected: isSelected(image._id) }"
                >
                  <td>
                    <input
                      type="checkbox"
                      class="fm-select-check"
                      :checked="isSelected(image._id)"
                      @click.stop="toggleSelect(image._id)"
                      :aria-label="`Select ${image.originalName}`"
                    />
                  </td>
                  <td class="fm-name-cell" @click="openInspector(image)">
                    <div class="fm-detail-thumb"><img :src="getPreviewUrl(image, { thumb: true })" :alt="image.originalName" /></div>
                    {{ image.originalName }}
                  </td>
                  <td><span class="fm-badge image">{{ getFormatLabel(image.mimeType) }}</span></td>
                  <td>{{ formatSize(image.size) }}</td>
                  <td>{{ formatDate(image.updatedAt || image.createdAt) }}</td>
                  <td>
                    <div class="fm-table-url-row">
                      <span class="fm-url-truncate">{{ image.cdnUrl }}</span>
                      <button
                        class="fm-copy-url-btn fm-copy-url-btn--sm"
                        :class="{ copied: copiedId === image._id }"
                        @click="copyAssetText(image.cdnUrl, image._id, 'CDN URL')"
                      >
                        <Check v-if="copiedId === image._id" :size="10" /><Link2 v-else :size="10" />
                        {{ copiedId === image._id ? 'Copied' : 'Copy' }}
                      </button>
                    </div>
                  </td>
                  <td class="fm-actions-cell">
                    <button class="fm-icon-btn" @click="openInspector(image)" title="Preview"><Maximize2 :size="13" /></button>
                    <button class="fm-icon-btn" @click="openReplaceImage(image)" title="Replace Asset (Same URL)"><RefreshCw :size="13" /></button>
                    <button class="fm-icon-btn" @click="openRenameImage(image)" title="Rename"><Pencil :size="13" /></button>
                    <button class="fm-icon-btn" @click="openMoveImage(image)" title="Move"><FolderInput :size="13" /></button>
                    <button class="fm-icon-btn danger" @click="confirmDeleteImage(image)" title="Delete"><Trash2 :size="13" /></button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>

    <!-- ===== Floating Bulk Action Bar ===== -->
    <div v-if="selectedIds.length > 0" class="fm-bulk-bar">
      <span class="fm-bulk-count">{{ selectedIds.length }} selected</span>
      <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="openBulkMove">
        <FolderInput :size="13" /> Move
      </button>
      <button class="fm-btn fm-btn-danger fm-btn-sm" @click="confirmBulkDelete">
        <Trash2 :size="13" /> Delete
      </button>
      <button class="fm-icon-btn" @click="clearSelection" title="Clear selection">
        <X :size="14" />
      </button>
    </div>

    <!-- ===== Inspector & Replace Modals ===== -->
    <AssetInspectorModal
      :image="inspectorImage"
      @close="closeInspector"
      @copy-text="copyAssetText"
      @open-tab="openImage"
      @action="handleInspectorAction"
    />

    <ReplaceAssetModal
      :target-image="replaceTarget"
      :loading="replaceLoading"
      :server-error="replaceError"
      @close="closeReplaceModal"
      @submit="submitReplaceImage"
      @version-restored="handleVersionRestored"
    />

    <ApiTokensModal
      :open="tokensModalOpen"
      :current-folder-id="explorerStore.currentFolderId"
      :folder-label="currentFolderLabel"
      @close="tokensModalOpen = false"
    />

    <!-- ===== Standard Modals ===== -->
    <!-- New Folder -->
    <div v-if="modal.newFolder" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><FolderPlus :size="16" /><h3>New Folder</h3></div>
        <div class="fm-modal-body">
          <input v-model="modal.folderName" class="fm-modal-input" placeholder="Enter folder name" @keyup.enter="submitNewFolder" autofocus />
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitNewFolder" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Create
          </button>
        </div>
      </div>
    </div>

    <!-- Rename Folder -->
    <div v-if="modal.renameFolder" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><Pencil :size="16" /><h3>Rename Folder</h3></div>
        <div class="fm-modal-body">
          <input v-model="modal.folderName" class="fm-modal-input" placeholder="New folder name" @keyup.enter="submitRenameFolder" autofocus />
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitRenameFolder" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Rename
          </button>
        </div>
      </div>
    </div>

    <!-- Rename Image -->
    <div v-if="modal.renameImage" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><Pencil :size="16" /><h3>Rename Image</h3></div>
        <div class="fm-modal-body">
          <input v-model="modal.imageName" class="fm-modal-input" placeholder="New name" @keyup.enter="submitRenameImage" autofocus />
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitRenameImage" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Rename
          </button>
        </div>
      </div>
    </div>

    <!-- Move Image (Single or Bulk) -->
    <div v-if="modal.moveImage" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar">
          <FolderInput :size="16" />
          <h3>{{ modal.bulkMove ? `Move ${selectedIds.length} Images` : 'Move Image' }}</h3>
        </div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">Select destination directory:</p>
          <div class="fm-folder-list">
            <button class="fm-folder-option" :class="{ active: modal.targetFolderId === null }" @click="modal.targetFolderId = null">
              <HardDrive :size="14" /> Root
            </button>
            <button
              v-for="f in explorerStore.flattenedFolders"
              :key="f._id"
              class="fm-folder-option"
              :style="{ paddingLeft: `${10 + f.depth * 14}px` }"
              :class="{ active: modal.targetFolderId === f._id }"
              @click="modal.targetFolderId = f._id"
            >
              <Folder :size="14" /> {{ f.name }}
            </button>
          </div>
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitMoveImage" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Move Here
          </button>
        </div>
      </div>
    </div>

    <!-- Delete Confirm (Single or Bulk) -->
    <div v-if="modal.deleteConfirm" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Move to Trash</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            <template v-if="modal.deleteTarget?.type === 'folder'">Move <strong>{{ modal.deleteTarget.item.name }}</strong> and all images inside to Trash? You can restore them within 30 days.</template>
            <template v-else-if="modal.deleteTarget?.type === 'bulk'">Move <strong>{{ modal.deleteTarget.ids.length }} selected image(s)</strong> to Trash? You can restore them within 30 days.</template>
            <template v-else>Move <strong>{{ modal.deleteTarget?.item?.originalName }}</strong> to Trash? You can restore it within 30 days.</template>
          </p>
          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals">Cancel</button>
          <button class="fm-btn fm-btn-danger" @click="submitDelete" :disabled="modal.loading">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Delete
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useExplorerStore } from '../stores/explorer'
import { useTrashStore } from '../stores/trash'
import { useToastStore } from '../stores/toast'
import AppTopbar from '../components/AppTopbar.vue'
import FolderSidebar from '../components/FolderSidebar.vue'
import FolderIcon from '../components/FolderIcon.vue'
import AssetCard from '../components/AssetCard.vue'
import AssetInspectorModal from '../components/AssetInspectorModal.vue'
import ReplaceAssetModal from '../components/ReplaceAssetModal.vue'
import ApiTokensModal from '../components/ApiTokensModal.vue'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel } from '../utils/format'
import {
  HardDrive, Folder, FolderOpen, FolderPlus, FolderInput,
  ChevronRight, Upload, LayoutGrid, Grid3x3, Table2, Loader2,
  AlertCircle, Pencil, Trash2, Link2, Check, ArrowUpDown, ArrowUp,
  ArrowDown, RefreshCw, Search, X, Maximize2, CheckSquare
} from 'lucide-vue-next'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const explorerStore = useExplorerStore()
const trashStore = useTrashStore()
const toastStore = useToastStore()

const mobileSidebarOpen = ref(false)
const tokensModalOpen = ref(false)
const searchQuery = ref('')

const currentFolderLabel = computed(() => {
  if (!explorerStore.breadcrumb.length) return 'Root'
  return `Root / ${explorerStore.breadcrumb.map((b) => b.name).join(' / ')}`
})
const typeFilter = ref('all')
const typeFilterOptions = [
  { value: 'all', label: 'All' },
  { value: 'image/png', label: 'PNG' },
  { value: 'image/jpeg', label: 'JPEG' },
  { value: 'image/webp', label: 'WebP' },
  { value: 'image/svg+xml', label: 'SVG' },
  { value: 'image/gif', label: 'GIF' },
]

const viewMode = ref('grid') // 'grid' | 'compact' | 'table'
const sortBy = ref('name')
const sortDir = ref('asc')
function toggleSortDir() { sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc' }
function setSortBy(field) { if (sortBy.value === field) toggleSortDir(); else { sortBy.value = field; sortDir.value = 'asc' } }

function sortItems(arr, key) {
  return [...arr].sort((a, b) => {
    let va, vb
    if (key === 'name') { va = (a.name || a.originalName || '').toLowerCase(); vb = (b.name || b.originalName || '').toLowerCase() }
    else if (key === 'date') { va = new Date(a.updatedAt || a.createdAt); vb = new Date(b.updatedAt || b.createdAt) }
    else if (key === 'size') { va = a.size || 0; vb = b.size || 0 }
    else if (key === 'type') { va = (a.mimeType || 'folder').toLowerCase(); vb = (b.mimeType || 'folder').toLowerCase() }
    if (va < vb) return sortDir.value === 'asc' ? -1 : 1
    if (va > vb) return sortDir.value === 'asc' ? 1 : -1
    return 0
  })
}

const filteredFolders = computed(() => {
  if (typeFilter.value !== 'all') return []
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return explorerStore.folders
  return explorerStore.folders.filter((f) => f.name.toLowerCase().includes(q))
})

const filteredImages = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return explorerStore.images.filter((img) => {
    if (typeFilter.value !== 'all' && img.mimeType !== typeFilter.value) return false
    if (q && !img.originalName.toLowerCase().includes(q)) return false
    return true
  })
})

const sortedFolders = computed(() => sortItems(filteredFolders.value, sortBy.value === 'size' ? 'name' : sortBy.value))
const sortedImages = computed(() => sortItems(filteredImages.value, sortBy.value))

function clearFilters() {
  searchQuery.value = ''
  typeFilter.value = 'all'
}

// Selection
const selectedIds = ref([])
const isSelected = (id) => selectedIds.value.includes(id)
function toggleSelect(id) {
  if (isSelected(id)) selectedIds.value = selectedIds.value.filter((x) => x !== id)
  else selectedIds.value = [...selectedIds.value, id]
}
const allImagesSelected = computed(() =>
  sortedImages.value.length > 0 && sortedImages.value.every((img) => selectedIds.value.includes(img._id))
)
function toggleSelectAll() {
  if (allImagesSelected.value) selectedIds.value = []
  else selectedIds.value = sortedImages.value.map((img) => img._id)
}
function clearSelection() { selectedIds.value = [] }

// Route-driven folder navigation (browser Back/Forward safe)
async function goToFolder(folderId) {
  mobileSidebarOpen.value = false
  clearSelection()
  const targetId = folderId ? String(folderId) : null
  const currentRouteId = route.params.folderId ? String(route.params.folderId) : null
  if (targetId === currentRouteId) return
  await router.push(targetId ? { name: 'Dashboard', params: { folderId: targetId } } : { name: 'Dashboard' })
}

let routeSyncSeq = 0
async function syncFolderFromRoute(rawFolderId, forceTreeRefresh = false) {
  const seq = ++routeSyncSeq
  mobileSidebarOpen.value = false
  clearSelection()
  closeInspector()
  closeReplaceModal()
  closeModals()

  if (!explorerStore.foldersLoaded || forceTreeRefresh) {
    await explorerStore.fetchAllFolders()
    if (seq !== routeSyncSeq) return
  }

  const folderId = rawFolderId ? String(rawFolderId) : null
  if (folderId && explorerStore.foldersLoaded && !explorerStore.hasFolder(folderId)) {
    toastStore.error('Folder not found or was deleted')
    await router.replace({ name: 'Dashboard' })
    return
  }

  await explorerStore.navigateTo(folderId)
}

// Inspector & Replace Modals
const inspectorImage = ref(null)
function openInspector(image) { inspectorImage.value = image }
function closeInspector() { inspectorImage.value = null }
function handleInspectorAction(action, target) {
  closeInspector()
  if (action === 'replace') openReplaceImage(target)
  else if (action === 'rename') openRenameImage(target)
  else if (action === 'move') openMoveImage(target)
  else if (action === 'delete') confirmDeleteImage(target)
}

const replaceTarget = ref(null)
const replaceLoading = ref(false)
const replaceError = ref('')
function openReplaceImage(image) {
  closeModals()
  replaceError.value = ''
  replaceTarget.value = image
}
function closeReplaceModal() {
  replaceTarget.value = null
  replaceLoading.value = false
  replaceError.value = ''
}
async function submitReplaceImage({ imageId, file, keepOriginalName }) {
  replaceLoading.value = true
  replaceError.value = ''
  try {
    await explorerStore.replaceImage(imageId, file, keepOriginalName)
    toastStore.success('Asset replaced (CDN URL preserved)')
    closeReplaceModal()
  } catch (err) {
    replaceError.value = err.response?.data?.message || 'Replace failed'
    replaceLoading.value = false
  }
}
function handleVersionRestored(updatedImage) {
  if (!updatedImage) return
  const idx = explorerStore.images.findIndex((i) => i._id === updatedImage._id)
  if (idx !== -1) explorerStore.images[idx] = { ...explorerStore.images[idx], ...updatedImage }
  if (replaceTarget.value?._id === updatedImage._id) {
    replaceTarget.value = { ...replaceTarget.value, ...updatedImage }
  }
}

// Upload
const fileInput = ref(null)
const isDragging = ref(false)
let dragCounter = 0
const uploading = ref(false)
const uploadLabel = ref('')
const uploadPercent = ref(0)
const copiedId = ref(null)

const totalSizeLabel = computed(() => {
  const total = explorerStore.images.reduce((a, i) => a + i.size, 0)
  return formatSize(total)
})

function handleWorkspaceDragOver() {
  dragCounter++
  isDragging.value = true
}
function handleWorkspaceDragLeave() {
  dragCounter = Math.max(0, dragCounter - 1)
  if (dragCounter === 0) isDragging.value = false
}
function triggerUpload() {
  mobileSidebarOpen.value = false
  fileInput.value?.click()
}
async function handleUpload(e) {
  const files = Array.from(e.target.files)
  await processFiles(files)
  e.target.value = ''
}
async function handleDrop(e) {
  dragCounter = 0
  isDragging.value = false
  const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
  if (files.length === 0) {
    toastStore.error('Only image files can be uploaded.')
    return
  }
  await processFiles(files)
}
async function processFiles(files) {
  if (!files.length) return
  uploading.value = true
  uploadPercent.value = 0
  let okCount = 0
  for (let i = 0; i < files.length; i++) {
    uploadLabel.value = `${i + 1}/${files.length}`
    uploadPercent.value = 0
    try {
      await explorerStore.uploadImage(files[i], (pct) => { uploadPercent.value = pct })
      okCount++
    } catch (err) {
      toastStore.error(err.response?.data?.message || `Failed: ${files[i].name}`)
    }
  }
  uploading.value = false
  if (okCount > 0) {
    toastStore.success(`Uploaded ${okCount} image${okCount === 1 ? '' : 's'}`)
  }
}

// Standard Modals
const modal = ref({
  newFolder: false, renameFolder: false, renameImage: false,
  moveImage: false, bulkMove: false, deleteConfirm: false,
  folderName: '', imageName: '', targetFolderId: null,
  targetItem: null, deleteTarget: null, error: '', loading: false,
})

function closeModals() {
  Object.assign(modal.value, {
    newFolder: false, renameFolder: false, renameImage: false,
    moveImage: false, bulkMove: false, deleteConfirm: false,
    folderName: '', imageName: '', targetFolderId: null,
    targetItem: null, deleteTarget: null, error: '', loading: false,
  })
}

function openNewFolder() {
  mobileSidebarOpen.value = false
  closeModals()
  modal.value.newFolder = true
}
async function submitNewFolder() {
  if (!modal.value.folderName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try {
    await explorerStore.createFolder(modal.value.folderName, explorerStore.currentFolderId)
    toastStore.success('Folder created')
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed'
    modal.value.loading = false
  }
}

function openRenameFolder(folder) { closeModals(); modal.value.renameFolder = true; modal.value.folderName = folder.name; modal.value.targetItem = folder }
async function submitRenameFolder() {
  if (!modal.value.folderName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try {
    await explorerStore.renameFolder(modal.value.targetItem._id, modal.value.folderName)
    toastStore.success('Folder renamed')
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed'
    modal.value.loading = false
  }
}
function confirmDeleteFolder(folder) { closeModals(); modal.value.deleteConfirm = true; modal.value.deleteTarget = { type: 'folder', item: folder } }

function openRenameImage(image) { closeModals(); modal.value.renameImage = true; modal.value.imageName = image.originalName; modal.value.targetItem = image }
async function submitRenameImage() {
  if (!modal.value.imageName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try {
    await explorerStore.renameImage(modal.value.targetItem._id, modal.value.imageName)
    toastStore.success('Image renamed')
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed'
    modal.value.loading = false
  }
}

function openMoveImage(image) {
  closeModals()
  modal.value.moveImage = true
  modal.value.targetItem = image
  modal.value.targetFolderId = image.folderId || null
}
function openBulkMove() {
  if (selectedIds.value.length === 0) return
  closeModals()
  modal.value.moveImage = true
  modal.value.bulkMove = true
  modal.value.targetFolderId = explorerStore.currentFolderId || null
}
async function submitMoveImage() {
  modal.value.loading = true; modal.value.error = ''
  try {
    if (modal.value.bulkMove) {
      const { moved, failed } = await explorerStore.bulkMoveImages(selectedIds.value, modal.value.targetFolderId)
      clearSelection()
      if (moved > 0) toastStore.success(`Moved ${moved} image${moved === 1 ? '' : 's'}`)
      if (failed > 0) toastStore.error(`${failed} image(s) failed to move`)
    } else {
      await explorerStore.moveImage(modal.value.targetItem._id, modal.value.targetFolderId)
      toastStore.success('Image moved')
    }
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Failed'
    modal.value.loading = false
  }
}

function confirmDeleteImage(image) { closeModals(); modal.value.deleteConfirm = true; modal.value.deleteTarget = { type: 'image', item: image } }
function confirmBulkDelete() {
  if (selectedIds.value.length === 0) return
  closeModals()
  modal.value.deleteConfirm = true
  modal.value.deleteTarget = { type: 'bulk', ids: [...selectedIds.value] }
}
async function submitDelete() {
  modal.value.loading = true; modal.value.error = ''
  try {
    const { type, item, ids } = modal.value.deleteTarget
    if (type === 'folder') {
      await explorerStore.deleteFolder(item._id)
      toastStore.success('Moved folder to Trash')
    } else if (type === 'bulk') {
      const { deleted, failed } = await explorerStore.bulkDeleteImages(ids)
      clearSelection()
      if (deleted > 0) toastStore.success(`Moved ${deleted} image${deleted === 1 ? '' : 's'} to Trash`)
      if (failed > 0) toastStore.error(`${failed} image(s) failed`)
    } else {
      await explorerStore.deleteImage(item._id)
      selectedIds.value = selectedIds.value.filter((x) => x !== item._id)
      toastStore.success('Moved image to Trash')
    }
    trashStore.fetchTrash()
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Delete failed'
    modal.value.loading = false
  }
}

function copyAssetText(text, id, label = 'URL') {
  navigator.clipboard.writeText(text).then(() => {
    if (id) {
      copiedId.value = id
      setTimeout(() => { if (copiedId.value === id) copiedId.value = null }, 2200)
    }
    toastStore.success(`Copied ${label} to clipboard`)
  }).catch(() => {
    toastStore.error('Could not copy to clipboard')
  })
}
function openImage(url) { window.open(url, '_blank', 'noopener,noreferrer') }
function handleLogout() { authStore.logout(); router.push('/login') }

function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (tokensModalOpen.value) tokensModalOpen.value = false
    else if (inspectorImage.value) closeInspector()
    else if (replaceTarget.value) closeReplaceModal()
    else if (mobileSidebarOpen.value) mobileSidebarOpen.value = false
    else closeModals()
  }
}

watch(
  () => route.params.folderId,
  (newId, oldId) => {
    if (newId !== oldId) {
      syncFolderFromRoute(newId)
    }
  }
)

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  await Promise.all([
    authStore.refreshProfile(),
    trashStore.fetchTrash(),
    syncFolderFromRoute(route.params.folderId, true),
  ])
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})
</script>
