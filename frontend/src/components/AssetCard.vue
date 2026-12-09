<template>
  <article class="asset-card" :class="{ selected }">
    <div
      class="asset-card-media"
      :class="{ 'fm-checkerboard': isImage }"
      @click="$emit('inspect', image)"
    >
      <div class="asset-card-check" @click.stop="$emit('toggle-select', image._id)">
        <input
          type="checkbox"
          class="fm-select-check"
          :checked="selected"
          @click.stop="$emit('toggle-select', image._id)"
          :aria-label="`Select ${image.originalName}`"
        />
      </div>

      <span class="asset-card-format">{{ getFormatLabel(image.mimeType) }}</span>

      <img
        v-if="isImage"
        :src="getPreviewUrl(image, { thumb: true })"
        :alt="image.originalName"
        loading="lazy"
        decoding="async"
        class="asset-card-img"
        :class="{ loaded: imgLoaded }"
        @load="imgLoaded = true"
      />
      <FileTypeCard
        v-else
        :mime-type="image.mimeType"
        :filename="image.originalName"
        :asset-type="image.assetType"
      />

      <div class="asset-card-hover-inspect">
        <span class="asset-card-inspect-pill">
          <Maximize2 :size="12" /> {{ isImage ? 'Preview' : 'Open' }}
        </span>
      </div>
    </div>

    <div class="asset-card-body">
      <div class="asset-card-title" :title="image.originalName">{{ image.originalName }}</div>

      <div class="asset-card-meta">
        <span>{{ formatSize(image.size) }}</span>
        <span>{{ formatDate(image.updatedAt || image.createdAt) }}</span>
      </div>

      <div class="asset-card-footer">
        <button
          class="fm-copy-url-btn fm-copy-url-btn--sm"
          :class="{ copied }"
          @click="$emit('copy', image)"
        >
          <Check v-if="copied" :size="11" />
          <Link2 v-else :size="11" />
          {{ copied ? 'Copied' : 'Copy URL' }}
        </button>

        <div class="asset-card-actions">
          <button class="fm-icon-btn" @click="$emit('replace', image)" title="Replace Asset (Same URL)">
            <RefreshCw :size="13" />
          </button>
          <button class="fm-icon-btn" @click="$emit('rename', image)" title="Rename">
            <Pencil :size="13" />
          </button>
          <button class="fm-icon-btn" @click="$emit('move', image)" title="Move">
            <FolderInput :size="13" />
          </button>
          <button class="fm-icon-btn danger" @click="$emit('delete', image)" title="Delete">
            <Trash2 :size="13" />
          </button>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Maximize2, Check, Link2, RefreshCw, Pencil, FolderInput, Trash2 } from 'lucide-vue-next'
import FileTypeCard from './FileTypeCard.vue'
import { formatSize, formatDate, getPreviewUrl, getFormatLabel, isImageAsset } from '../utils/format'

const props = defineProps({
  image: { type: Object, required: true },
  selected: { type: Boolean, default: false },
  copied: { type: Boolean, default: false },
})

defineEmits(['inspect', 'toggle-select', 'copy', 'replace', 'rename', 'move', 'delete'])

const imgLoaded = ref(false)
const isImage = computed(() => isImageAsset(props.image))

watch(() => props.image?.updatedAt, () => {
  imgLoaded.value = false
})
</script>
