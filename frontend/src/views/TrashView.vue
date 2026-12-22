<template>
  <div class="fm-app">
    <AppTopbar
      :show-menu-toggle="true"
      badge-text="Trash"
      @toggle-menu="mobileSidebarOpen = !mobileSidebarOpen"
      @navigate-home="router.push('/dashboard')"
      @navigate-admin="router.push('/admin')"
      @logout="handleLogout"
    />

    <div class="fm-body">
      <FolderSidebar
        :open="mobileSidebarOpen"
        :collapsed="explorerStore.sidebarCollapsed"
        :folders="explorerStore.flattenedFolders"
        :current-folder-id="null"
        :is-trash-active="true"
        :trash-count="trashStore.count"
        :item-count="trashStore.count"
        :total-folders="explorerStore.allFolders.length"
        :total-size-label="trashSizeLabel"
        :used-bytes="authStore.user?.usedBytes || 0"
        :quota-bytes="authStore.user?.quotaBytes || 524288000"
        @close="mobileSidebarOpen = false"
        @toggle-collapse="explorerStore.toggleSidebarCollapsed()"
        @upload="router.push('/dashboard')"
        @new-folder="router.push('/dashboard')"
        @select-folder="(fid) => router.push(fid ? `/dashboard/${fid}` : '/dashboard')"
        @open-recent="router.push('/dashboard?view=recent')"
        @open-trash="mobileSidebarOpen = false"
      />

      <main class="fm-main">
        <div class="fm-workspace-bar">
          <div class="fm-workspace-left">
            <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:15px;">
              <Trash2 :size="17" style="color:var(--danger)" />
              <span>Trash Bin</span>
            </div>
            <span class="fm-summary-chip">
              {{ trashStore.count }} item{{ trashStore.count === 1 ? '' : 's' }} · Auto-purged after 30 days
            </span>
          </div>

          <div class="fm-workspace-controls">
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="router.push('/dashboard')">
              <ArrowLeft :size="13" /> Back to Files
            </button>
            <button
              v-if="!trashStore.isEmpty"
              class="fm-btn fm-btn-danger fm-btn-sm"
              @click="confirmEmptyOpen = true"
            >
              <Trash2 :size="13" /> Empty Trash
            </button>
          </div>
        </div>

        <div class="fm-content">
          <div v-if="trashStore.loading" class="fm-skeletons">
            <div v-for="i in 4" :key="i" class="fm-skeleton" style="height:120px"></div>
          </div>

          <div v-else-if="trashStore.isEmpty" class="fm-empty">
            <div class="fm-empty-icon"><Trash2 :size="28" /></div>
            <p class="fm-empty-title">Trash is empty</p>
            <p class="fm-empty-sub">Deleted folders and images appear here for 30 days before permanent removal.</p>
            <button class="fm-btn fm-btn-primary fm-btn-sm" @click="router.push('/dashboard')">
              Go to Workspace
            </button>
          </div>

          <div v-else class="fm-list">
            <table class="fm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Original Location</th>
                  <th>Size</th>
                  <th>Deleted</th>
                  <th class="fm-th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in trashStore.folders" :key="f._id" class="fm-table-row">
                  <td class="fm-name-cell" style="cursor:default">
                    <div class="fm-cell-flex">
                      <FolderIcon :size="18" style="flex-shrink:0" />
                      <span class="fm-cell-text">{{ f.name }}</span>
                    </div>
                  </td>
                  <td><span class="fm-badge">Folder</span></td>
                  <td style="font-size:12px; color:var(--text-muted)">{{ f.originalPath || 'Root' }}</td>
                  <td>—</td>
                  <td style="font-size:12.5px; color:var(--text-muted); white-space:nowrap;">{{ formatDate(f.trashedAt) }}</td>
                  <td class="fm-actions-cell">
                    <div class="fm-actions-group">
                      <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="handleRestoreFolder(f)">
                        <RotateCcw :size="12" /> Restore
                      </button>
                      <button class="fm-icon-btn danger" title="Delete Forever" @click="openPermanentDelete('folder', f)">
                        <Trash2 :size="13" />
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-for="img in trashStore.images" :key="img._id" class="fm-table-row">
                  <td class="fm-name-cell" style="cursor:default">
                    <div class="fm-cell-flex">
                      <div class="fm-detail-thumb">
                        <img v-if="isImageAsset(img)" :src="getPreviewUrl(img, { thumb: true })" :alt="img.originalName" loading="lazy" decoding="async" />
                        <FileTypeCard v-else :mime-type="img.mimeType" :filename="img.originalName" :asset-type="img.assetType" compact />
                      </div>
                      <span class="fm-cell-text" :title="img.originalName">{{ img.originalName }}</span>
                    </div>
                  </td>
                  <td><span class="fm-badge image">{{ getFormatLabel(img.mimeType) }}</span></td>
                  <td style="font-size:12px; color:var(--text-muted)">{{ img.originalPath || 'Root' }}</td>
                  <td style="white-space:nowrap;">{{ formatSize(img.size) }}</td>
                  <td style="font-size:12.5px; color:var(--text-muted); white-space:nowrap;">{{ formatDate(img.trashedAt) }}</td>
                  <td class="fm-actions-cell">
                    <div class="fm-actions-group">
                      <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="handleRestoreImage(img)">
                        <RotateCcw :size="12" /> Restore
                      </button>
                      <button class="fm-icon-btn danger" title="Delete Forever" @click="openPermanentDelete('image', img)">
                        <Trash2 :size="13" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>

    <!-- Empty Trash Confirm Modal -->
    <div v-if="confirmEmptyOpen" class="fm-modal-overlay" @click.self="confirmEmptyOpen = false">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Empty Trash?</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            Permanently delete all <strong>{{ trashStore.count }}</strong> trashed item(s) and free up storage? This cannot be undone.
          </p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="confirmEmptyOpen = false" :disabled="busy">Cancel</button>
          <button class="fm-btn fm-btn-danger" @click="handleEmptyTrash" :disabled="busy">
            <Loader2 v-if="busy" :size="13" class="spin" /> Empty Trash
          </button>
        </div>
      </div>
    </div>

    <!-- Permanent Single Delete Modal -->
    <div v-if="permanentTarget" class="fm-modal-overlay" @click.self="permanentTarget = null">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Delete Forever?</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            Permanently delete <strong>{{ permanentTarget.item.name || permanentTarget.item.originalName }}</strong>? This cannot be undone.
          </p>
        </div>
        <div class="fm-modal-footer">
          <button class="fm-btn fm-btn-ghost" @click="permanentTarget = null" :disabled="busy">Cancel</button>
          <button class="fm-btn fm-btn-danger" @click="handlePermanentDelete" :disabled="busy">
            <Loader2 v-if="busy" :size="13" class="spin" /> Delete Forever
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
import { useTrashStore } from '../stores/trash'
import { useToastStore } from '../stores/toast'
import AppTopbar from '../components/AppTopbar.vue'
import FolderSidebar from '../components/FolderSidebar.vue'
import FolderIcon from '../components/FolderIcon.vue'
import FileTypeCard from '../components/FileTypeCard.vue'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel, isImageAsset } from '../utils/format'
import { Trash2, ArrowLeft, RotateCcw, Loader2 } from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const explorerStore = useExplorerStore()
const trashStore = useTrashStore()
const toastStore = useToastStore()

const mobileSidebarOpen = ref(false)
const confirmEmptyOpen = ref(false)
const permanentTarget = ref(null)
const busy = ref(false)

const trashSizeLabel = computed(() => {
  const bytes = trashStore.images.reduce((a, i) => a + (i.size || 0), 0)
  return formatSize(bytes)
})

async function handleRestoreFolder(folder) {
  try {
    await trashStore.restoreFolder(folder._id)
    toastStore.success(`Restored folder "${folder.name}"`)
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Restore failed')
  }
}

async function handleRestoreImage(img) {
  try {
    await trashStore.restoreImage(img._id)
    toastStore.success(`Restored "${img.originalName}"`)
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Restore failed')
  }
}

function openPermanentDelete(type, item) {
  permanentTarget.value = { type, item }
}

async function handlePermanentDelete() {
  if (!permanentTarget.value) return
  busy.value = true
  try {
    const { type, item } = permanentTarget.value
    if (type === 'folder') await trashStore.deleteFolderForever(item._id)
    else await trashStore.deleteImageForever(item._id)
    toastStore.success('Permanently deleted')
    permanentTarget.value = null
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Delete failed')
  } finally {
    busy.value = false
  }
}

async function handleEmptyTrash() {
  busy.value = true
  try {
    await trashStore.emptyTrash()
    toastStore.success('Trash emptied')
    confirmEmptyOpen.value = false
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Failed to empty Trash')
  } finally {
    busy.value = false
  }
}

function handleLogout() {
  authStore.logout()
  router.push('/login')
}

onMounted(async () => {
  await Promise.all([
    authStore.refreshProfile(),
    explorerStore.fetchAllFolders(),
    trashStore.fetchTrash(),
  ])
})
</script>
