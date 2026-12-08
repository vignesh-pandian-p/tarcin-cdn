<template>
  <div class="fm-app">
    <!-- ===== Top Bar ===== -->
    <header class="fm-topbar">
      <div class="fm-topbar-left">
        <div class="fm-logo">
          <ImageIcon :size="18" /> TarcinCDN
        </div>
      </div>
      <div class="fm-topbar-right">
        <button v-if="authStore.isAdmin" class="admin-panel-btn" @click="router.push('/admin')">
          <Shield :size="13" /> Admin Panel
        </button>
        <div class="fm-user">
          <div class="fm-avatar">{{ authStore.user?.username?.[0]?.toUpperCase() }}</div>
          <span class="fm-username">{{ authStore.user?.username }}</span>
        </div>
        <button class="btn-logout-top" @click="handleLogout"><LogOut :size="13" /> Sign Out</button>
      </div>
    </header>

    <!-- ===== Ribbon ===== -->
    <div class="fm-ribbon">
      <!-- New / Upload -->
      <div class="fm-ribbon-group">
        <button class="fm-ribbon-btn" @click="openNewFolder">
          <FolderPlus :size="22" /><span>New Folder</span>
        </button>
        <button class="fm-ribbon-btn" @click="triggerUpload">
          <Upload :size="22" /><span>Upload</span>
        </button>
      </div>

      <!-- View modes -->
      <div class="fm-ribbon-group">
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'very-big' }" @click="viewMode = 'very-big'" title="Very Big Icons">
          <LayoutDashboard :size="22" /><span>Very Big</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'extra-large' }" @click="viewMode = 'extra-large'" title="Extra Large Icons">
          <LayoutGrid :size="22" /><span>Large</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'medium' }" @click="viewMode = 'medium'" title="Medium Icons">
          <Grid2x2 :size="22" /><span>Medium</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'small' }" @click="viewMode = 'small'" title="Small Icons">
          <Grid3x3 :size="22" /><span>Small</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'list' }" @click="viewMode = 'list'" title="List">
          <AlignLeft :size="22" /><span>List</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'details' }" @click="viewMode = 'details'" title="Details">
          <Table2 :size="22" /><span>Details</span>
        </button>
      </div>

      <!-- Sort -->
      <div class="fm-ribbon-group">
        <div class="fm-sort-wrap">
          <ArrowUpDown :size="14" class="fm-sort-icon" />
          <select v-model="sortBy" class="fm-sort-select">
            <option value="name">Name</option>
            <option value="date">Date Modified</option>
            <option value="size">Size</option>
            <option value="type">Type</option>
          </select>
          <button class="fm-sort-dir-btn" @click="toggleSortDir" :title="sortDir === 'asc' ? 'Ascending' : 'Descending'">
            <ArrowUp v-if="sortDir === 'asc'" :size="14" />
            <ArrowDown v-else :size="14" />
          </button>
        </div>
      </div>

      <!-- Upload feedback -->
      <div v-if="uploading" class="fm-ribbon-info"><Loader2 :size="13" class="spin" /> Uploading {{ uploadLabel }}...</div>
      <div v-if="uploadError" class="fm-ribbon-error"><AlertCircle :size="13" /> {{ uploadError }}</div>
    </div>

    <div class="fm-body">
      <!-- ===== Sidebar ===== -->
      <aside class="fm-sidebar">
        <div class="fm-sidebar-section">
          <span class="fm-sidebar-label">Navigation</span>
          <button class="fm-tree-item" :class="{ active: !explorerStore.currentFolderId }" @click="explorerStore.navigateTo(null, null)">
            <HardDrive :size="16" /> Root
          </button>
          <button v-for="f in explorerStore.allFolders" :key="f._id"
            class="fm-tree-item indent"
            :class="{ active: explorerStore.currentFolderId === f._id }"
            @click="explorerStore.navigateTo(f._id, f.name)"
          >
            <FolderOpen v-if="explorerStore.currentFolderId === f._id" :size="15" />
            <Folder v-else :size="15" />
            {{ f.name }}
          </button>
        </div>
        <div class="fm-sidebar-divider"></div>
        <div class="fm-sidebar-section">
          <span class="fm-sidebar-label">Storage</span>
          <div class="fm-stat"><ImageIcon :size="13" /> {{ explorerStore.images.length + explorerStore.folders.length }} items</div>
          <div class="fm-stat"><FolderOpen :size="13" /> {{ explorerStore.allFolders.length }} folders</div>
          <div class="fm-stat"><Database :size="13" /> {{ totalSizeMB }}</div>
        </div>
      </aside>

      <!-- ===== Main ===== -->
      <main class="fm-main">
        <!-- Address Bar -->
        <div class="fm-addressbar">
          <nav class="fm-breadcrumb">
            <ChevronRight :size="13" class="fm-crumb-sep" style="opacity:0.3" />
            <button class="fm-crumb" :class="{ active: !explorerStore.currentFolderId }" @click="explorerStore.navigateTo(null, null)">
              <HardDrive :size="12" /> Root
            </button>
            <template v-for="(crumb, i) in explorerStore.breadcrumb" :key="crumb._id">
              <ChevronRight :size="13" class="fm-crumb-sep" />
              <button class="fm-crumb" :class="{ active: i === explorerStore.breadcrumb.length - 1 }" @click="explorerStore.navigateTo(crumb._id, crumb.name)">
                {{ crumb.name }}
              </button>
            </template>
          </nav>
        </div>

        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="handleUpload" />

        <!-- Content -->
        <div class="fm-content" :class="{ 'drag-over': isDragging }" @dragover.prevent="isDragging = true" @dragleave="isDragging = false" @drop.prevent="handleDrop">

          <!-- Loading -->
          <div v-if="explorerStore.loading" class="fm-skeletons" :class="`fm-skeletons--${viewMode}`">
            <div v-for="i in 8" :key="i" class="fm-skeleton"></div>
          </div>

          <!-- Empty -->
          <div v-else-if="explorerStore.isEmpty" class="fm-empty">
            <div class="fm-empty-icon"><FolderOpen :size="36" /></div>
            <p class="fm-empty-title">This folder is empty</p>
            <p class="fm-empty-sub">Drag images here or click Upload</p>
          </div>

          <!-- ===== EXTRA LARGE / MEDIUM / SMALL / VERY BIG ICONS ===== -->
          <div v-else-if="['very-big','extra-large','medium','small'].includes(viewMode)" class="fm-icons-grid" :class="`fm-icons-grid--${viewMode}`">

            <!-- Folders -->
            <div v-for="folder in sortedFolders" :key="folder._id" class="fm-icon-item fm-icon-folder" @dblclick="explorerStore.navigateTo(folder._id, folder.name)">
              <FolderIcon :size="folderIconSize" />
              <span class="fm-icon-label" :title="folder.name">{{ folder.name }}</span>
              <div class="fm-icon-actions">
                <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)" title="Rename"><Pencil :size="12" /></button>
                <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)" title="Delete"><Trash2 :size="12" /></button>
              </div>
            </div>

            <!-- Images -->
            <div v-for="image in sortedImages" :key="image._id" class="fm-icon-item fm-icon-image">
              <div class="fm-icon-thumb">
                <img :src="getPreviewUrl(image)" :alt="image.originalName" loading="lazy" />
                <div class="fm-icon-thumb-overlay">
                  <button class="fm-overlay-btn" @click="openImage(image.cdnUrl)"><ExternalLink :size="12" /></button>
                </div>
              </div>
              <span class="fm-icon-label" :title="image.originalName">{{ image.originalName }}</span>
              <button class="fm-copy-url-btn" @click="copyUrl(image.cdnUrl, image._id)" :class="{ copied: copiedId === image._id }">
                <Check v-if="copiedId === image._id" :size="11" /> <Link2 v-else :size="11" />
                {{ copiedId === image._id ? 'Copied!' : 'Copy URL' }}
              </button>
              <div class="fm-icon-actions">
                <button class="fm-icon-btn" @click="openReplaceImage(image)" title="Replace Asset (Same URL)"><RefreshCw :size="12" /></button>
                <button class="fm-icon-btn" @click="openRenameImage(image)" title="Rename"><Pencil :size="12" /></button>
                <button class="fm-icon-btn" @click="openMoveImage(image)" title="Move"><FolderInput :size="12" /></button>
                <button class="fm-icon-btn danger" @click="confirmDeleteImage(image)" title="Delete"><Trash2 :size="12" /></button>
              </div>
            </div>
          </div>

          <!-- ===== LIST view ===== -->
          <div v-else-if="viewMode === 'list'" class="fm-listview">
            <div v-for="folder in sortedFolders" :key="folder._id" class="fm-listview-item fm-listview-folder" @dblclick="explorerStore.navigateTo(folder._id, folder.name)">
              <FolderIcon :size="20" />
              <span class="fm-listview-name">{{ folder.name }}</span>
              <div class="fm-listview-actions">
                <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)"><Pencil :size="12" /></button>
                <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)"><Trash2 :size="12" /></button>
              </div>
            </div>
            <div v-for="image in sortedImages" :key="image._id" class="fm-listview-item fm-listview-image">
              <div class="fm-listview-img-icon">
                <img :src="getPreviewUrl(image)" :alt="image.originalName" loading="lazy" />
              </div>
              <span class="fm-listview-name">{{ image.originalName }}</span>
              <div class="fm-listview-actions">
                <button class="fm-copy-url-btn fm-copy-url-btn--sm" @click="copyUrl(image.cdnUrl, image._id)" :class="{ copied: copiedId === image._id }">
                  <Check v-if="copiedId === image._id" :size="10" /><Link2 v-else :size="10" /> {{ copiedId === image._id ? 'Copied!' : 'Copy URL' }}
                </button>
                <button class="fm-icon-btn" @click="openImage(image.cdnUrl)" title="Open"><ExternalLink :size="12" /></button>
                <button class="fm-icon-btn" @click="openReplaceImage(image)" title="Replace Asset (Same URL)"><RefreshCw :size="12" /></button>
                <button class="fm-icon-btn" @click="openRenameImage(image)" title="Rename"><Pencil :size="12" /></button>
                <button class="fm-icon-btn" @click="openMoveImage(image)" title="Move"><FolderInput :size="12" /></button>
                <button class="fm-icon-btn danger" @click="confirmDeleteImage(image)" title="Delete"><Trash2 :size="12" /></button>
              </div>
            </div>
          </div>

          <!-- ===== DETAILS view ===== -->
          <div v-else class="fm-list">
            <table class="fm-table">
              <thead>
                <tr>
                  <th @click="setSortBy('name')" class="fm-th-sortable">Name <span v-if="sortBy==='name'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th>Type</th>
                  <th @click="setSortBy('size')" class="fm-th-sortable">Size <span v-if="sortBy==='size'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th @click="setSortBy('date')" class="fm-th-sortable">Date Modified <span v-if="sortBy==='date'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th>CDN URL</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="folder in sortedFolders" :key="folder._id" class="fm-table-row" @dblclick="explorerStore.navigateTo(folder._id, folder.name)">
                  <td class="fm-name-cell">
                    <FolderIcon :size="18" />
                    {{ folder.name }}
                  </td>
                  <td><span class="fm-badge">Folder</span></td>
                  <td>—</td>
                  <td>{{ formatDate(folder.createdAt) }}</td>
                  <td>—</td>
                  <td class="fm-actions-cell">
                    <button class="fm-icon-btn" @click="openRenameFolder(folder)"><Pencil :size="13" /></button>
                    <button class="fm-icon-btn danger" @click="confirmDeleteFolder(folder)"><Trash2 :size="13" /></button>
                  </td>
                </tr>
                <tr v-for="image in sortedImages" :key="image._id" class="fm-table-row">
                  <td class="fm-name-cell">
                    <div class="fm-detail-thumb"><img :src="getPreviewUrl(image)" :alt="image.originalName" /></div>
                    {{ image.originalName }}
                  </td>
                  <td><span class="fm-badge image">{{ image.mimeType?.split('/')[1]?.toUpperCase() }}</span></td>
                  <td>{{ formatSize(image.size) }}</td>
                  <td>{{ formatDate(image.updatedAt || image.createdAt) }}</td>
                  <td>
                    <div class="fm-table-url-row">
                      <span class="fm-url-truncate">{{ image.cdnUrl }}</span>
                      <button class="fm-copy-url-btn fm-copy-url-btn--sm" @click="copyUrl(image.cdnUrl, image._id)" :class="{ copied: copiedId === image._id }">
                        <Check v-if="copiedId === image._id" :size="10" /><Link2 v-else :size="10" /> {{ copiedId === image._id ? 'Copied!' : 'URL' }}
                      </button>
                    </div>
                  </td>
                  <td class="fm-actions-cell">
                    <button class="fm-icon-btn" @click="openImage(image.cdnUrl)" title="Open"><ExternalLink :size="13" /></button>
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

        <!-- Status Bar -->
        <div class="fm-statusbar">
          <span><Folder :size="12" /> {{ explorerStore.folders.length }} folder{{ explorerStore.folders.length !== 1 ? 's' : '' }}</span>
          <span><ImageIcon :size="12" /> {{ explorerStore.images.length }} image{{ explorerStore.images.length !== 1 ? 's' : '' }}</span>
          <span><Database :size="12" /> {{ totalSizeMB }}</span>
          <span class="fm-statusbar-view"><Eye :size="12" /> {{ viewModeLabel }}</span>
        </div>
      </main>
    </div>

    <!-- ===== Modals ===== -->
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
    <!-- Move Image -->
    <div v-if="modal.moveImage" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar"><FolderInput :size="16" /><h3>Move Image</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">Select destination:</p>
          <div class="fm-folder-list">
            <button class="fm-folder-option" :class="{ active: modal.targetFolderId === null }" @click="modal.targetFolderId = null"><HardDrive :size="14" /> Root</button>
            <button v-for="f in explorerStore.allFolders" :key="f._id" class="fm-folder-option" :class="{ active: modal.targetFolderId === f._id }" @click="modal.targetFolderId = f._id">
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
    <!-- Replace Image -->
    <div v-if="modal.replaceImage" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal fm-modal--wide">
        <div class="fm-modal-titlebar"><RefreshCw :size="16" /><h3>Replace Asset (Keep Same URL)</h3></div>
        <div class="fm-modal-body">
          <div class="fm-replace-current">
            <div class="fm-replace-thumb">
              <img :src="getPreviewUrl(modal.targetItem)" :alt="modal.targetItem?.originalName" />
            </div>
            <div class="fm-replace-meta">
              <div class="fm-replace-name" :title="modal.targetItem?.originalName">{{ modal.targetItem?.originalName }}</div>
              <div class="fm-replace-badges">
                <span class="fm-badge image">{{ expectedTypeInfo?.label || modal.targetItem?.mimeType }} only</span>
                <span>{{ formatSize(modal.targetItem?.size || 0) }}</span>
              </div>
            </div>
          </div>

          <div class="fm-replace-url-note" :title="modal.targetItem?.cdnUrl">
            <Link2 :size="12" style="flex-shrink:0" />
            <span>URL stays identical: {{ modal.targetItem?.cdnUrl }}</span>
          </div>

          <input
            ref="replaceFileInput"
            type="file"
            :accept="modal.targetItem?.mimeType"
            class="hidden"
            @change="handleReplaceFileSelect"
          />

          <div
            v-if="!modal.replaceFile"
            class="fm-replace-dropzone"
            :class="{ 'drag-over': replaceDragging }"
            @click="triggerReplaceFile"
            @dragover.prevent="replaceDragging = true"
            @dragleave="replaceDragging = false"
            @drop.prevent="handleReplaceDrop"
          >
            <Upload :size="22" />
            <div class="fm-replace-dropzone-title">Click or drag a {{ expectedTypeInfo?.label }} file here</div>
            <div class="fm-replace-dropzone-sub">
              Strict type lock: only {{ expectedTypeInfo?.extensions.join(' / ') }} files up to 20 MB are allowed
            </div>
          </div>

          <div v-else class="fm-replace-new">
            <div class="fm-replace-thumb">
              <img :src="modal.replacePreviewUrl" :alt="modal.replaceFile.name" />
            </div>
            <div class="fm-replace-meta">
              <div class="fm-replace-name" :title="modal.replaceFile.name">{{ modal.replaceFile.name }}</div>
              <div class="fm-replace-badges">
                <span>{{ formatSize(modal.targetItem?.size || 0) }} → <strong>{{ formatSize(modal.replaceFile.size) }}</strong></span>
              </div>
            </div>
            <button type="button" class="fm-btn fm-btn-ghost fm-btn-sm" @click="triggerReplaceFile" :disabled="modal.loading">Change</button>
          </div>

          <label class="fm-replace-checkbox">
            <input type="checkbox" v-model="modal.keepOriginalName" :disabled="modal.loading" />
            <span>Keep current display name (<strong>{{ modal.targetItem?.originalName }}</strong>)</span>
          </label>

          <p v-if="modal.error" class="fm-modal-error"><AlertCircle :size="13" />{{ modal.error }}</p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="closeModals" :disabled="modal.loading">Cancel</button>
          <button class="fm-btn fm-btn-primary" @click="submitReplaceImage" :disabled="modal.loading || !modal.replaceFile">
            <Loader2 v-if="modal.loading" :size="13" class="spin" /> Replace Asset
          </button>
        </div>
      </div>
    </div>
    <!-- Delete -->
    <div v-if="modal.deleteConfirm" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Confirm Delete</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            <template v-if="modal.deleteTarget?.type === 'folder'">Delete <strong>{{ modal.deleteTarget.item.name }}</strong> and all images inside? This cannot be undone.</template>
            <template v-else>Delete <strong>{{ modal.deleteTarget?.item?.originalName }}</strong>? This cannot be undone.</template>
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
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useExplorerStore } from '../stores/explorer'
import FolderIcon from '../components/FolderIcon.vue'
import {
  ImageIcon, LogOut, HardDrive, Folder, FolderOpen, FolderPlus, FolderInput,
  Database, ChevronRight, Upload, LayoutGrid, LayoutDashboard, Grid2x2, Grid3x3, AlignLeft,
  Table2, Loader2, AlertCircle, Pencil, Trash2, ExternalLink, Link2, Check,
  ArrowUpDown, ArrowUp, ArrowDown, Eye, Shield, RefreshCw
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const explorerStore = useExplorerStore()

// View mode: 'extra-large' | 'medium' | 'small' | 'tiles' | 'list' | 'details'
const viewMode = ref('medium')
const folderIconSize = computed(() => ({ 'very-big': 80, 'extra-large': 56, medium: 44, small: 30 })[viewMode.value] || 44)
const viewModeLabel = computed(() => ({
  'very-big': 'Very Big Icons', 'extra-large': 'Extra Large Icons', medium: 'Medium Icons', small: 'Small Icons',
  list: 'List', details: 'Details'
})[viewMode.value])

// Sort
const sortBy = ref('name') // name | date | size | type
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
const sortedFolders = computed(() => sortItems(explorerStore.folders, sortBy.value === 'size' ? 'name' : sortBy.value))
const sortedImages = computed(() => sortItems(explorerStore.images, sortBy.value))

const fileInput = ref(null)
const replaceFileInput = ref(null)
const isDragging = ref(false)
const replaceDragging = ref(false)
const uploading = ref(false)
const uploadLabel = ref('')
const uploadError = ref('')
const copiedId = ref(null)

const ALLOWED_REPLACE_TYPES = {
  'image/jpeg': { label: 'JPEG', extensions: ['.jpg', '.jpeg', '.jpe'] },
  'image/png': { label: 'PNG', extensions: ['.png'] },
  'image/gif': { label: 'GIF', extensions: ['.gif'] },
  'image/webp': { label: 'WebP', extensions: ['.webp'] },
  'image/svg+xml': { label: 'SVG', extensions: ['.svg'] },
  'image/bmp': { label: 'BMP', extensions: ['.bmp'] },
}

const modal = ref({
  newFolder: false, renameFolder: false, renameImage: false,
  moveImage: false, replaceImage: false, deleteConfirm: false,
  folderName: '', imageName: '', targetFolderId: null,
  targetItem: null, deleteTarget: null,
  replaceFile: null, replacePreviewUrl: '', keepOriginalName: true,
  error: '', loading: false,
})

const expectedTypeInfo = computed(() => ALLOWED_REPLACE_TYPES[modal.value.targetItem?.mimeType] || null)

const totalSizeMB = computed(() => {
  const total = explorerStore.images.reduce((a, i) => a + i.size, 0)
  return total === 0 ? '0 B' : formatSize(total)
})

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}
function formatDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function getPreviewUrl(image) {
  if (!image?.cdnUrl) return ''
  const stamp = image.updatedAt || image.createdAt
  return stamp ? `${image.cdnUrl}?v=${new Date(stamp).getTime()}` : image.cdnUrl
}

function revokeReplacePreview() {
  if (modal.value.replacePreviewUrl) {
    URL.revokeObjectURL(modal.value.replacePreviewUrl)
  }
}

function closeModals() {
  revokeReplacePreview()
  if (replaceFileInput.value) replaceFileInput.value.value = ''
  replaceDragging.value = false
  Object.assign(modal.value, {
    newFolder: false, renameFolder: false, renameImage: false,
    moveImage: false, replaceImage: false, deleteConfirm: false,
    folderName: '', imageName: '', targetFolderId: null,
    targetItem: null, deleteTarget: null,
    replaceFile: null, replacePreviewUrl: '', keepOriginalName: true,
    error: '', loading: false,
  })
}

function triggerUpload() { fileInput.value?.click() }
async function handleUpload(e) { const files = Array.from(e.target.files); await processFiles(files); e.target.value = '' }
async function handleDrop(e) { isDragging.value = false; const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/')); await processFiles(files) }
async function processFiles(files) {
  if (!files.length) return
  uploadError.value = ''; uploading.value = true
  for (let i = 0; i < files.length; i++) {
    uploadLabel.value = `${i + 1}/${files.length}`
    try { await explorerStore.uploadImage(files[i]) }
    catch (err) { uploadError.value = err.response?.data?.message || `Failed: ${files[i].name}` }
  }
  uploading.value = false
}

function openNewFolder() { modal.value.newFolder = true; modal.value.folderName = ''; modal.value.error = '' }
async function submitNewFolder() {
  if (!modal.value.folderName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try { await explorerStore.createFolder(modal.value.folderName, explorerStore.currentFolderId); closeModals() }
  catch (err) { modal.value.error = err.response?.data?.message || 'Failed'; modal.value.loading = false }
}

function openRenameFolder(folder) { modal.value.renameFolder = true; modal.value.folderName = folder.name; modal.value.targetItem = folder; modal.value.error = '' }
async function submitRenameFolder() {
  if (!modal.value.folderName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try { await explorerStore.renameFolder(modal.value.targetItem._id, modal.value.folderName); closeModals() }
  catch (err) { modal.value.error = err.response?.data?.message || 'Failed'; modal.value.loading = false }
}
function confirmDeleteFolder(folder) { modal.value.deleteConfirm = true; modal.value.deleteTarget = { type: 'folder', item: folder }; modal.value.error = '' }

function openRenameImage(image) { modal.value.renameImage = true; modal.value.imageName = image.originalName; modal.value.targetItem = image; modal.value.error = '' }
async function submitRenameImage() {
  if (!modal.value.imageName.trim()) return
  modal.value.loading = true; modal.value.error = ''
  try { await explorerStore.renameImage(modal.value.targetItem._id, modal.value.imageName); closeModals() }
  catch (err) { modal.value.error = err.response?.data?.message || 'Failed'; modal.value.loading = false }
}
function openMoveImage(image) { modal.value.moveImage = true; modal.value.targetItem = image; modal.value.targetFolderId = image.folderId || null; modal.value.error = '' }
async function submitMoveImage() {
  modal.value.loading = true; modal.value.error = ''
  try { await explorerStore.moveImage(modal.value.targetItem._id, modal.value.targetFolderId); closeModals() }
  catch (err) { modal.value.error = err.response?.data?.message || 'Failed'; modal.value.loading = false }
}

function openReplaceImage(image) {
  closeModals()
  modal.value.replaceImage = true
  modal.value.targetItem = image
  modal.value.keepOriginalName = true
}
function triggerReplaceFile() { replaceFileInput.value?.click() }
function validateReplacementFile(file, targetImage) {
  const expectedMime = targetImage?.mimeType
  const typeInfo = ALLOWED_REPLACE_TYPES[expectedMime]
  if (!typeInfo) return `Unsupported target image type: ${expectedMime || 'unknown'}`

  if (file.type !== expectedMime) {
    const receivedLabel = ALLOWED_REPLACE_TYPES[file.type]?.label || file.type || 'unknown type'
    return `File type mismatch: this asset is ${typeInfo.label} (${expectedMime}) and cannot be replaced with ${receivedLabel}.`
  }

  const dotIdx = file.name.lastIndexOf('.')
  const ext = dotIdx !== -1 ? file.name.slice(dotIdx).toLowerCase() : ''
  if (!typeInfo.extensions.includes(ext)) {
    return `Invalid extension: expected ${typeInfo.extensions.join(' or ')} for ${typeInfo.label} assets.`
  }

  if (file.size > 20 * 1024 * 1024) {
    return 'File too large. Maximum size is 20 MB.'
  }
  return ''
}
function setReplacementFile(file) {
  if (!file || !modal.value.targetItem) return
  const validationError = validateReplacementFile(file, modal.value.targetItem)
  if (validationError) {
    modal.value.error = validationError
    return
  }
  revokeReplacePreview()
  modal.value.error = ''
  modal.value.replaceFile = file
  modal.value.replacePreviewUrl = URL.createObjectURL(file)
}
function handleReplaceFileSelect(e) {
  const file = e.target.files?.[0]
  if (file) setReplacementFile(file)
  e.target.value = ''
}
function handleReplaceDrop(e) {
  replaceDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) setReplacementFile(file)
}
async function submitReplaceImage() {
  if (!modal.value.replaceFile || !modal.value.targetItem) return
  modal.value.loading = true
  modal.value.error = ''
  try {
    await explorerStore.replaceImage(modal.value.targetItem._id, modal.value.replaceFile, modal.value.keepOriginalName)
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Replace failed'
    modal.value.loading = false
  }
}
function confirmDeleteImage(image) { modal.value.deleteConfirm = true; modal.value.deleteTarget = { type: 'image', item: image }; modal.value.error = '' }
async function submitDelete() {
  modal.value.loading = true; modal.value.error = ''
  try {
    const { type, item } = modal.value.deleteTarget
    if (type === 'folder') await explorerStore.deleteFolder(item._id)
    else await explorerStore.deleteImage(item._id)
    closeModals()
  } catch (err) { modal.value.error = err.response?.data?.message || 'Delete failed'; modal.value.loading = false }
}

function copyUrl(url, id) {
  navigator.clipboard.writeText(url).then(() => { copiedId.value = id; setTimeout(() => copiedId.value = null, 2500) })
}
function openImage(url) { window.open(url, '_blank') }
function handleLogout() { authStore.logout(); router.push('/login') }

onMounted(async () => {
  await explorerStore.fetchContents()
  await explorerStore.fetchAllFolders()
})
</script>
