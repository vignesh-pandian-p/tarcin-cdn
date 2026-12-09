<template>
  <div v-if="open" class="fm-modal-overlay" @click.self="$emit('close')">
    <div class="fm-modal" style="max-width:740px; max-height:90vh; display:flex; flex-direction:column;">
      <div class="fm-modal-titlebar" style="justify-content:space-between">
        <div style="display:flex; align-items:center; gap:10px;">
          <KeyRound :size="16" />
          <h3>Personal API Tokens</h3>
        </div>
        <button class="fm-icon-btn" @click="$emit('close')" aria-label="Close"><X :size="15" /></button>
      </div>

      <div class="fm-modal-body" style="overflow-y:auto; gap:16px;">
        <!-- Generate Form -->
        <div style="display:flex; gap:8px;">
          <input
            v-model="tokenName"
            class="fm-modal-input"
            placeholder="Token name (e.g. website-ci, mobile-app)"
            @keyup.enter="createToken"
          />
          <button class="fm-btn fm-btn-primary" @click="createToken" :disabled="creating">
            <Loader2 v-if="creating" :size="13" class="spin" />
            <Plus v-else :size="14" />
            Generate
          </button>
        </div>

        <!-- One-time Plaintext Reveal -->
        <div v-if="newPlaintextToken" class="fm-token-reveal">
          <div style="font-size:12px; font-weight:700; color:var(--success);">
            Copy this token now — it won&apos;t be shown again.
          </div>
          <div style="display:flex; gap:8px;">
            <input class="fm-modal-input" :value="newPlaintextToken" readonly />
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="copyText(newPlaintextToken, 'API token')">
              <Copy :size="12" /> Copy
            </button>
          </div>
        </div>

        <p v-if="error" class="fm-modal-error"><AlertCircle :size="13" /> {{ error }}</p>

        <!-- Active Tokens List -->
        <div>
          <div style="font-size:12px; font-weight:700; color:var(--text-secondary); margin-bottom:8px;">
            Active Tokens ({{ tokens.length }})
          </div>
          <div v-if="loading" style="font-size:12.5px; color:var(--text-muted)">Loading tokens...</div>
          <div v-else-if="tokens.length === 0" class="fm-versions-empty">
            No active API tokens yet. Generate one above to integrate uploads into scripts or CI/CD.
          </div>
          <div v-else class="fm-versions-list">
            <div v-for="t in tokens" :key="t._id" class="fm-version-row">
              <KeyRound :size="14" style="color:var(--primary); flex-shrink:0;" />
              <div class="fm-version-info">
                <div class="fm-version-name">{{ t.name }}</div>
                <div class="fm-version-sub">
                  <code>{{ t.tokenPrefix }}</code> · Created {{ formatDate(t.createdAt) }}
                  <template v-if="t.lastUsedAt"> · Last used {{ formatDate(t.lastUsedAt) }}</template>
                </div>
              </div>
              <button class="fm-icon-btn danger" title="Revoke token" @click="revokeToken(t)">
                <Trash2 :size="13" />
              </button>
            </div>
          </div>
        </div>

        <!-- Ready-to-Copy curl Snippets -->
        <div style="border-top:1px solid var(--border); padding-top:14px; display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:700; color:var(--text-secondary);">cURL Examples</span>
            <span class="fm-badge">Target folder: {{ folderLabel }}</span>
          </div>

          <div v-for="ex in curlExamples" :key="ex.label" style="display:flex; flex-direction:column; gap:5px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:12px; font-weight:600; color:var(--primary);">{{ ex.label }}</span>
              <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="copyText(ex.cmd, ex.label)">
                <Copy :size="11" /> Copy
              </button>
            </div>
            <pre class="fm-code-snippet">{{ ex.cmd }}</pre>
          </div>
        </div>
      </div>

      <div class="fm-modal-footer">
        <button class="fm-btn fm-btn-primary" @click="$emit('close')">Done</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { KeyRound, X, Plus, Copy, Trash2, AlertCircle, Loader2 } from 'lucide-vue-next'
import api from '../api/axios'
import { useToastStore } from '../stores/toast'
import { formatDate } from '../utils/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  currentFolderId: { type: String, default: null },
  folderLabel: { type: String, default: 'Root' },
})

defineEmits(['close'])

const toastStore = useToastStore()

const tokens = ref([])
const loading = ref(false)
const creating = ref(false)
const tokenName = ref('')
const newPlaintextToken = ref('')
const error = ref('')

const apiBase = computed(() => {
  const configured = import.meta.env.VITE_API_URL || '/api'
  if (configured.startsWith('http')) return configured.replace(/\/$/, '')
  return `${window.location.origin}${configured.startsWith('/') ? configured : `/${configured}`}`
})

const authTokenPlaceholder = computed(() => newPlaintextToken.value || 'tcdn_YOUR_API_TOKEN')

const curlExamples = computed(() => {
  const base = apiBase.value
  const tok = authTokenPlaceholder.value
  const folderField = props.currentFolderId ? ` \\\n  -F "folderId=${props.currentFolderId}"` : ''
  const folderQuery = props.currentFolderId ? `?folderId=${props.currentFolderId}` : ''

  return [
    {
      label: 'Upload Image',
      cmd: `curl -X POST "${base}/images/upload" \\\n  -H "Authorization: Bearer ${tok}" \\\n  -F "image=@./banner.png"${folderField}`,
    },
    {
      label: 'Replace Image (Keep Same URL)',
      cmd: `curl -X PUT "${base}/images/<IMAGE_ID>/replace" \\\n  -H "Authorization: Bearer ${tok}" \\\n  -F "image=@./updated-banner.png" \\\n  -F "keepOriginalName=true"`,
    },
    {
      label: 'List Folder Images',
      cmd: `curl -X GET "${base}/images${folderQuery}" \\\n  -H "Authorization: Bearer ${tok}"`,
    },
    {
      label: 'Move Image to Trash',
      cmd: `curl -X DELETE "${base}/images/<IMAGE_ID>" \\\n  -H "Authorization: Bearer ${tok}"`,
    },
  ]
})

async function fetchTokens() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get('/tokens')
    tokens.value = data.tokens || []
  } catch (err) {
    error.value = err.response?.data?.message || 'Failed to load tokens'
  } finally {
    loading.value = false
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      newPlaintextToken.value = ''
      tokenName.value = ''
      error.value = ''
      fetchTokens()
    }
  }
)

async function createToken() {
  const name = tokenName.value.trim()
  if (name.length < 2) {
    error.value = 'Please enter a token name (at least 2 characters)'
    return
  }
  creating.value = true
  error.value = ''
  try {
    const { data } = await api.post('/tokens', { name })
    newPlaintextToken.value = data.token
    tokens.value.unshift(data.record)
    tokenName.value = ''
    toastStore.success('API token generated')
  } catch (err) {
    error.value = err.response?.data?.message || 'Failed to create token'
  } finally {
    creating.value = false
  }
}

async function revokeToken(t) {
  try {
    await api.delete(`/tokens/${t._id}`)
    tokens.value = tokens.value.filter((x) => x._id !== t._id)
    toastStore.success(`Revoked token "${t.name}"`)
  } catch (err) {
    toastStore.error(err.response?.data?.message || 'Failed to revoke token')
  }
}

function copyText(text, label) {
  navigator.clipboard.writeText(text).then(() => {
    toastStore.success(`Copied ${label}`)
  }).catch(() => {
    toastStore.error('Copy failed')
  })
}
</script>
