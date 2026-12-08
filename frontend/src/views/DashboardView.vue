<template>
  <div class="fm-app">
    <!-- ===== Top Bar ===== -->
    <header class="fm-topbar">
      <div class="fm-topbar-left">
        <button class="fm-mobile-menu-btn" @click="mobileSidebarOpen = !mobileSidebarOpen" aria-label="Toggle folder navigation">
          <Menu :size="17" />
        </button>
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
      <div class="fm-ribbon-group">
        <button class="fm-ribbon-btn" @click="openNewFolder">
          <FolderPlus :size="20" /><span>New Folder</span>
        </button>
        <button class="fm-ribbon-btn" @click="triggerUpload">
          <Upload :size="20" /><span>Upload</span>
        </button>
      </div>

      <!-- View modes -->
      <div class="fm-ribbon-group">
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'very-big' }" @click="viewMode = 'very-big'" title="Very Big Icons">
          <LayoutDashboard :size="20" /><span>Very Big</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'extra-large' }" @click="viewMode = 'extra-large'" title="Extra Large Icons">
          <LayoutGrid :size="20" /><span>Large</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'medium' }" @click="viewMode = 'medium'" title="Medium Icons">
          <Grid2x2 :size="20" /><span>Medium</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'small' }" @click="viewMode = 'small'" title="Small Icons">
          <Grid3x3 :size="20" /><span>Small</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'list' }" @click="viewMode = 'list'" title="List">
          <AlignLeft :size="20" /><span>List</span>
        </button>
        <button class="fm-ribbon-btn" :class="{ active: viewMode === 'details' }" @click="viewMode = 'details'" title="Details">
          <Table2 :size="20" /><span>Details</span>
        </button>
      </div>

      <!-- Sort -->
      <div class="fm-ribbon-group">
        <div class="fm-sort-wrap">
          <ArrowUpDown :size="14" class="fm-sort-icon" />
          <select v-model="sortBy" class="fm-sort-select" aria-label="Sort items by">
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

      <!-- Select all toggle -->
      <div v-if="sortedImages.length > 0" class="fm-ribbon-group">
        <button class="fm-ribbon-btn" :class="{ active: allImagesSelected }" @click="toggleSelectAll" title="Select or clear all images">
          <CheckSquare :size="20" /><span>{{ allImagesSelected ? 'Deselect' : 'Select All' }}</span>
        </button>
      </div>
    </div>

    <div class="fm-body">
      <div v-if="mobileSidebarOpen" class="fm-sidebar-backdrop" @click="mobileSidebarOpen = false"></div>

      <!-- ===== Sidebar ===== -->
      <aside class="fm-sidebar" :class="{ open: mobileSidebarOpen }">
        <div class="fm-sidebar-section">
          <span class="fm-sidebar-label">Navigation</span>
          <button class="fm-tree-item" :class="{ active: !explorerStore.currentFolderId }" @click="goToFolder(null, null)">
            <HardDrive :size="16" /> Root
          </button>
          <button
            v-for="f in explorerStore.flattenedFolders"
            :key="f._id"
            class="fm-tree-item indent"
            :style="{ paddingLeft: `${20 + f.depth * 14}px` }"
            :class="{ active: explorerStore.currentFolderId === f._id }"
            @click="goToFolder(f._id, f.name)"
          >
            <FolderOpen v-if="explorerStore.currentFolderId === f._id" :size="15" />
            <Folder v-else :size="15" />
            {{ f.name }}
          </button>
        </div>
        <div class="fm-sidebar-divider"></div>
        <div class="fm-sidebar-section">
          <span class="fm-sidebar-label">Current Folder</span>
          <div class="fm-stat"><ImageIcon :size="13" /> {{ explorerStore.images.length + explorerStore.folders.length }} items</div>
          <div class="fm-stat"><FolderOpen :size="13" /> {{ explorerStore.allFolders.length }} total folders</div>
          <div class="fm-stat"><Database :size="13" /> {{ totalSizeMB }}</div>
        </div>
      </aside>

      <!-- ===== Main ===== -->
      <main class="fm-main">
        <!-- Address Bar -->
        <div class="fm-addressbar">
          <nav class="fm-breadcrumb" aria-label="Breadcrumb">
            <ChevronRight :size="13" class="fm-crumb-sep" style="opacity:0.3" />
            <button class="fm-crumb" :class="{ active: !explorerStore.currentFolderId }" @click="goToFolder(null, null)">
              <HardDrive :size="12" /> Root
            </button>
            <template v-for="(crumb, i) in explorerStore.breadcrumb" :key="crumb._id">
              <ChevronRight :size="13" class="fm-crumb-sep" />
              <button class="fm-crumb" :class="{ active: i === explorerStore.breadcrumb.length - 1 }" @click="goToFolder(crumb._id, crumb.name)">
                {{ crumb.name }}
              </button>
            </template>
          </nav>
        </div>

        <!-- Search & Filter Bar -->
        <div class="fm-toolbar-filters">
          <div class="fm-search-wrap">
            <Search :size="14" class="fm-search-icon" />
            <input
              v-model="searchQuery"
              type="text"
              class="fm-search-input"
              placeholder="Search folders & images..."
              aria-label="Search folders and images"
            />
            <button v-if="searchQuery" class="fm-search-clear" @click="searchQuery = ''" aria-label="Clear search">
              <X :size="13" />
            </button>
          </div>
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

        <!-- Content -->
        <div
          class="fm-content"
          @dragover.prevent="handleWorkspaceDragOver"
          @dragleave.prevent="handleWorkspaceDragLeave"
          @drop.prevent="handleDrop"
        >
          <!-- Drag & Drop Overlay -->
          <div v-if="isDragging" class="fm-drop-overlay">
            <Upload :size="30" />
            <div class="fm-drop-overlay-title">Drop images here to upload</div>
            <span style="font-size:12.5px">PNG, JPEG, WebP, GIF, SVG, BMP up to 20 MB</span>
          </div>

          <!-- Loading -->
          <div v-else-if="explorerStore.loading" class="fm-skeletons" :class="`fm-skeletons--${viewMode}`">
            <div v-for="i in 8" :key="i" class="fm-skeleton"></div>
          </div>

          <!-- Empty Folder -->
          <div v-else-if="explorerStore.isEmpty" class="fm-empty">
            <div class="fm-empty-icon"><FolderOpen :size="36" /></div>
            <p class="fm-empty-title">This folder is empty</p>
            <p class="fm-empty-sub">Drag images here or click Upload to get started</p>
            <button class="fm-btn fm-btn-primary fm-btn-sm" @click="triggerUpload">
              <Upload :size="13" /> Upload Images
            </button>
          </div>

          <!-- No Filter Matches -->
          <div v-else-if="sortedFolders.length === 0 && sortedImages.length === 0" class="fm-empty">
            <div class="fm-empty-icon"><Search :size="32" /></div>
            <p class="fm-empty-title">No matching assets</p>
            <p class="fm-empty-sub">Try adjusting your search or image type filter</p>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="clearFilters">Clear Filters</button>
          </div>

          <!-- ===== ICON GRIDS ===== -->
          <div v-else-if="['very-big','extra-large','medium','small'].includes(viewMode)" class="fm-icons-grid" :class="`fm-icons-grid--${viewMode}`">
            <!-- Folders -->
            <div v-for="folder in sortedFolders" :key="folder._id" class="fm-icon-item fm-icon-folder" @dblclick="goToFolder(folder._id, folder.name)">
              <FolderIcon :size="folderIconSize" />
              <span class="fm-icon-label" :title="folder.name">{{ folder.name }}</span>
              <div class="fm-icon-actions">
                <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)" title="Rename"><Pencil :size="12" /></button>
                <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)" title="Delete"><Trash2 :size="12" /></button>
              </div>
            </div>

            <!-- Images -->
            <div
              v-for="image in sortedImages"
              :key="image._id"
              class="fm-icon-item fm-icon-image"
              :class="{ selected: isSelected(image._id) }"
            >
              <input
                type="checkbox"
                class="fm-select-check fm-icon-check"
                :checked="isSelected(image._id)"
                @click.stop="toggleSelect(image._id)"
                :aria-label="`Select ${image.originalName}`"
              />
              <div class="fm-icon-thumb" @click="openInspector(image)">
                <img :src="getPreviewUrl(image)" :alt="image.originalName" loading="lazy" />
                <div class="fm-icon-thumb-overlay">
                  <button class="fm-overlay-btn" @click.stop="openInspector(image)" title="Inspect"><Maximize2 :size="12" /></button>
                </div>
              </div>
              <span class="fm-icon-label" :title="image.originalName">{{ image.originalName }}</span>
              <button class="fm-copy-url-btn" @click="copyAssetText(image.cdnUrl, image._id, 'CDN URL')" :class="{ copied: copiedId === image._id }">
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
            <div v-for="folder in sortedFolders" :key="folder._id" class="fm-listview-item fm-listview-folder" @dblclick="goToFolder(folder._id, folder.name)">
              <FolderIcon :size="20" />
              <span class="fm-listview-name">{{ folder.name }}</span>
              <div class="fm-listview-actions">
                <button class="fm-icon-btn" @click.stop="openRenameFolder(folder)" title="Rename"><Pencil :size="12" /></button>
                <button class="fm-icon-btn danger" @click.stop="confirmDeleteFolder(folder)" title="Delete"><Trash2 :size="12" /></button>
              </div>
            </div>
            <div
              v-for="image in sortedImages"
              :key="image._id"
              class="fm-listview-item fm-listview-image"
              :class="{ selected: isSelected(image._id) }"
            >
              <input
                type="checkbox"
                class="fm-select-check"
                :checked="isSelected(image._id)"
                @click.stop="toggleSelect(image._id)"
                :aria-label="`Select ${image.originalName}`"
              />
              <div class="fm-listview-img-icon" @click="openInspector(image)">
                <img :src="getPreviewUrl(image)" :alt="image.originalName" loading="lazy" />
              </div>
              <span class="fm-listview-name" @click="openInspector(image)">{{ image.originalName }}</span>
              <div class="fm-listview-actions">
                <button class="fm-copy-url-btn fm-copy-url-btn--sm" @click="copyAssetText(image.cdnUrl, image._id, 'CDN URL')" :class="{ copied: copiedId === image._id }">
                  <Check v-if="copiedId === image._id" :size="10" /><Link2 v-else :size="10" /> {{ copiedId === image._id ? 'Copied!' : 'Copy URL' }}
                </button>
                <button class="fm-icon-btn" @click="openInspector(image)" title="Inspect"><Maximize2 :size="12" /></button>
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
                  <th>Type</th>
                  <th @click="setSortBy('size')" class="fm-th-sortable">Size <span v-if="sortBy==='size'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th @click="setSortBy('date')" class="fm-th-sortable">Date Modified <span v-if="sortBy==='date'">{{ sortDir==='asc' ? '↑' : '↓' }}</span></th>
                  <th>CDN URL</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="folder in sortedFolders" :key="folder._id" class="fm-table-row" @dblclick="goToFolder(folder._id, folder.name)">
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
                    <button class="fm-icon-btn" @click="openRenameFolder(folder)" title="Rename"><Pencil :size="13" /></button>
                    <button class="fm-icon-btn danger" @click="confirmDeleteFolder(folder)" title="Delete"><Trash2 :size="13" /></button>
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
                    <div class="fm-detail-thumb"><img :src="getPreviewUrl(image)" :alt="image.originalName" /></div>
                    {{ image.originalName }}
                  </td>
                  <td><span class="fm-badge image">{{ image.mimeType?.split('/')[1]?.replace('+xml','').toUpperCase() }}</span></td>
                  <td>{{ formatSize(image.size) }}</td>
                  <td>{{ formatDate(image.updatedAt || image.createdAt) }}</td>
                  <td>
                    <div class="fm-table-url-row">
                      <span class="fm-url-truncate">{{ image.cdnUrl }}</span>
                      <button class="fm-copy-url-btn fm-copy-url-btn--sm" @click="copyAssetText(image.cdnUrl, image._id, 'CDN URL')" :class="{ copied: copiedId === image._id }">
                        <Check v-if="copiedId === image._id" :size="10" /><Link2 v-else :size="10" /> {{ copiedId === image._id ? 'Copied!' : 'URL' }}
                      </button>
                    </div>
                  </td>
                  <td class="fm-actions-cell">
                    <button class="fm-icon-btn" @click="openInspector(image)" title="Inspect"><Maximize2 :size="13" /></button>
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
          <span><Folder :size="12" /> {{ sortedFolders.length }} folder{{ sortedFolders.length !== 1 ? 's' : '' }}</span>
          <span><ImageIcon :size="12" /> {{ sortedImages.length }} image{{ sortedImages.length !== 1 ? 's' : '' }}</span>
          <span><Database :size="12" /> {{ totalSizeMB }}</span>
          <span class="fm-statusbar-view"><Eye :size="12" /> {{ viewModeLabel }}</span>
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

    <!-- ===== Lightbox / Asset Inspector Modal ===== -->
    <div v-if="inspectorImage" class="fm-modal-overlay" @click.self="closeInspector">
      <div class="fm-modal fm-modal--inspector">
        <div class="fm-modal-titlebar">
          <ImageIcon :size="16" />
          <h3 style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Asset Inspector</h3>
          <button class="fm-icon-btn" @click="closeInspector" aria-label="Close inspector"><X :size="15" /></button>
        </div>
        <div class="fm-inspector-layout">
          <div class="fm-inspector-stage fm-checkerboard">
            <img :src="getPreviewUrl(inspectorImage)" :alt="inspectorImage.originalName" @load="onInspectorImageLoad" />
          </div>
          <div class="fm-inspector-details">
            <div class="fm-inspector-title">{{ inspectorImage.originalName }}</div>

            <div class="fm-inspector-meta-grid">
              <div class="fm-inspector-meta-item">
                <span class="fm-inspector-meta-label">Dimensions</span>
                <span class="fm-inspector-meta-val">{{ inspectorDims || 'Loading...' }}</span>
              </div>
              <div class="fm-inspector-meta-item">
                <span class="fm-inspector-meta-label">File Size</span>
                <span class="fm-inspector-meta-val">{{ formatSize(inspectorImage.size) }}</span>
              </div>
              <div class="fm-inspector-meta-item">
                <span class="fm-inspector-meta-label">Format</span>
                <span class="fm-inspector-meta-val">{{ ALLOWED_REPLACE_TYPES[inspectorImage.mimeType]?.label || inspectorImage.mimeType }}</span>
              </div>
              <div class="fm-inspector-meta-item">
                <span class="fm-inspector-meta-label">Last Updated</span>
                <span class="fm-inspector-meta-val">{{ formatDate(inspectorImage.updatedAt || inspectorImage.createdAt) }}</span>
              </div>
            </div>

            <div class="fm-inspector-url-box">{{ inspectorImage.cdnUrl }}</div>

            <div class="fm-inspector-copy-group">
              <button class="fm-copy-url-btn" @click="copyAssetText(inspectorImage.cdnUrl, inspectorImage._id, 'CDN URL')">
                <Link2 :size="12" /> Copy URL
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="copyAssetText(buildHtmlTag(inspectorImage), null, 'HTML <img> tag')">
                <Code :size="12" /> Copy &lt;img&gt;
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="copyAssetText(buildMarkdown(inspectorImage), null, 'Markdown')">
                <FileText :size="12" /> Markdown
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="openImage(inspectorImage.cdnUrl)">
                <ExternalLink :size="12" /> Open Tab
              </button>
              <a class="fm-btn fm-btn-ghost fm-btn-sm" :href="getPreviewUrl(inspectorImage)" :download="inspectorImage.originalName" style="text-decoration:none">
                <Download :size="12" /> Download
              </a>
            </div>

            <div class="fm-inspector-actions">
              <button class="fm-btn fm-btn-primary fm-btn-sm" @click="inspectToAction('replace')">
                <RefreshCw :size="12" /> Replace (Same URL)
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="inspectToAction('rename')">
                <Pencil :size="12" /> Rename
              </button>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="inspectToAction('move')">
                <FolderInput :size="12" /> Move
              </button>
              <button class="fm-btn fm-btn-danger fm-btn-sm" @click="inspectToAction('delete')">
                <Trash2 :size="12" /> Delete
              </button>
            </div>
          </div>
        </div>
      </div>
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
    <!-- Move Image (Single or Bulk) -->
    <div v-if="modal.moveImage" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar">
          <FolderInput :size="16" />
          <h3>{{ modal.bulkMove ? `Move ${selectedIds.length} Images` : 'Move Image' }}</h3>
        </div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">Select destination:</p>
          <div class="fm-folder-list">
            <button class="fm-folder-option" :class="{ active: modal.targetFolderId === null }" @click="modal.targetFolderId = null"><HardDrive :size="14" /> Root</button>
            <button v-for="f in explorerStore.flattenedFolders" :key="f._id" class="fm-folder-option" :style="{ paddingLeft: `${10 + f.depth * 14}px` }" :class="{ active: modal.targetFolderId === f._id }" @click="modal.targetFolderId = f._id">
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
    <!-- Delete (Single or Bulk) -->
    <div v-if="modal.deleteConfirm" class="fm-modal-overlay" @click.self="closeModals">
      <div class="fm-modal">
        <div class="fm-modal-titlebar danger"><Trash2 :size="16" /><h3>Confirm Delete</h3></div>
        <div class="fm-modal-body">
          <p class="fm-modal-sub">
            <template v-if="modal.deleteTarget?.type === 'folder'">Delete <strong>{{ modal.deleteTarget.item.name }}</strong> and all images inside? This cannot be undone.</template>
            <template v-else-if="modal.deleteTarget?.type === 'bulk'">Delete <strong>{{ modal.deleteTarget.ids.length }} selected image(s)</strong>? This cannot be undone.</template>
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
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useExplorerStore } from '../stores/explorer'
import { useToastStore } from '../stores/toast'
import FolderIcon from '../components/FolderIcon.vue'
import {
  ImageIcon, LogOut, HardDrive, Folder, FolderOpen, FolderPlus, FolderInput,
  Database, ChevronRight, Upload, LayoutGrid, LayoutDashboard, Grid2x2, Grid3x3, AlignLeft,
  Table2, Loader2, AlertCircle, Pencil, Trash2, ExternalLink, Link2, Check,
  ArrowUpDown, ArrowUp, ArrowDown, Eye, Shield, RefreshCw, Menu, Search, X,
  Maximize2, CheckSquare, Code, FileText, Download
} from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const explorerStore = useExplorerStore()
const toastStore = useToastStore()

const mobileSidebarOpen = ref(false)
const searchQuery = ref('')
const typeFilter = ref('all')
const typeFilterOptions = [
  { value: 'all', label: 'All' },
  { value: 'image/png', label: 'PNG' },
  { value: 'image/jpeg', label: 'JPEG' },
  { value: 'image/webp', label: 'WebP' },
  { value: 'image/svg+xml', label: 'SVG' },
  { value: 'image/gif', label: 'GIF' },
]

// View mode
const viewMode = ref('medium')
const folderIconSize = computed(() => ({ 'very-big': 80, 'extra-large': 56, medium: 44, small: 30 })[viewMode.value] || 44)
const viewModeLabel = computed(() => ({
  'very-big': 'Very Big Icons', 'extra-large': 'Extra Large Icons', medium: 'Medium Icons', small: 'Small Icons',
  list: 'List', details: 'Details'
})[viewMode.value])

// Sort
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

async function goToFolder(folderId, folderName) {
  mobileSidebarOpen.value = false
  clearSelection()
  await explorerStore.navigateTo(folderId, folderName)
}

// Inspector
const inspectorImage = ref(null)
const inspectorDims = ref('')
function openInspector(image) {
  inspectorDims.value = ''
  inspectorImage.value = image
}
function closeInspector() {
  inspectorImage.value = null
  inspectorDims.value = ''
}
function onInspectorImageLoad(e) {
  const el = e.target
  if (el?.naturalWidth && el?.naturalHeight) {
    inspectorDims.value = `${el.naturalWidth} × ${el.naturalHeight} px`
  }
}
function inspectToAction(action) {
  const target = inspectorImage.value
  if (!target) return
  closeInspector()
  if (action === 'replace') openReplaceImage(target)
  else if (action === 'rename') openRenameImage(target)
  else if (action === 'move') openMoveImage(target)
  else if (action === 'delete') confirmDeleteImage(target)
}

function buildHtmlTag(image) {
  const safeAlt = (image.originalName || 'image').replace(/"/g, '&quot;')
  return `<img src="${image.cdnUrl}" alt="${safeAlt}" />`
}
function buildMarkdown(image) {
  return `![${image.originalName || 'image'}](${image.cdnUrl})`
}

const fileInput = ref(null)
const replaceFileInput = ref(null)
const isDragging = ref(false)
let dragCounter = 0
const replaceDragging = ref(false)
const uploading = ref(false)
const uploadLabel = ref('')
const uploadPercent = ref(0)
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
  moveImage: false, bulkMove: false, replaceImage: false, deleteConfirm: false,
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
    moveImage: false, bulkMove: false, replaceImage: false, deleteConfirm: false,
    folderName: '', imageName: '', targetFolderId: null,
    targetItem: null, deleteTarget: null,
    replaceFile: null, replacePreviewUrl: '', keepOriginalName: true,
    error: '', loading: false,
  })
}

function handleWorkspaceDragOver() {
  dragCounter++
  isDragging.value = true
}
function handleWorkspaceDragLeave() {
  dragCounter = Math.max(0, dragCounter - 1)
  if (dragCounter === 0) isDragging.value = false
}

function triggerUpload() { fileInput.value?.click() }
async function handleUpload(e) { const files = Array.from(e.target.files); await processFiles(files); e.target.value = '' }
async function handleDrop(e) {
  dragCounter = 0
  isDragging.value = false
  const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'))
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
  let failMessage = ''
  for (let i = 0; i < files.length; i++) {
    uploadLabel.value = `${i + 1}/${files.length}`
    uploadPercent.value = 0
    try {
      await explorerStore.uploadImage(files[i], (pct) => { uploadPercent.value = pct })
      okCount++
    } catch (err) {
      failMessage = err.response?.data?.message || `Failed: ${files[i].name}`
      toastStore.error(failMessage)
    }
  }
  uploading.value = false
  if (okCount > 0) {
    toastStore.success(`Uploaded ${okCount} image${okCount === 1 ? '' : 's'}`)
  }
}

function openNewFolder() { closeModals(); modal.value.newFolder = true }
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
    toastStore.success('Asset replaced (CDN URL preserved)')
    closeModals()
  } catch (err) {
    modal.value.error = err.response?.data?.message || 'Replace failed'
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
      toastStore.success('Folder deleted')
    } else if (type === 'bulk') {
      const { deleted, failed } = await explorerStore.bulkDeleteImages(ids)
      clearSelection()
      if (deleted > 0) toastStore.success(`Deleted ${deleted} image${deleted === 1 ? '' : 's'}`)
      if (failed > 0) toastStore.error(`${failed} image(s) failed to delete`)
    } else {
      await explorerStore.deleteImage(item._id)
      selectedIds.value = selectedIds.value.filter((x) => x !== item._id)
      toastStore.success('Image deleted')
    }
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
    if (inspectorImage.value) closeInspector()
    else if (mobileSidebarOpen.value) mobileSidebarOpen.value = false
    else closeModals()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  await explorerStore.fetchContents()
  await explorerStore.fetchAllFolders()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  revokeReplacePreview()
})
</script>
