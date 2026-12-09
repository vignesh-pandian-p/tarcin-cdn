<template>
  <header class="app-topbar">
    <div class="app-topbar-left">
      <button
        v-if="showMenuToggle"
        class="fm-mobile-menu-btn"
        @click="$emit('toggle-menu')"
        aria-label="Toggle folder navigation"
      >
        <Menu :size="18" />
      </button>

      <div class="app-topbar-brand" @click="$emit('navigate-home')">
        <img src="/tarcin-cdn-logo.svg" alt="TarcinCDN" class="app-topbar-logo" />
        <span>TarcinCDN</span>
      </div>

      <span v-if="badgeText" class="admin-badge">
        <Shield :size="11" /> {{ badgeText }}
      </span>
    </div>

    <div v-if="showSearch" class="app-topbar-search">
      <div class="fm-search-wrap">
        <Search :size="14" class="fm-search-icon" />
        <input
          :value="search"
          type="text"
          class="fm-search-input"
          :placeholder="searchPlaceholder"
          :aria-label="searchPlaceholder"
          @input="$emit('update:search', $event.target.value)"
        />
        <button
          v-if="search"
          class="fm-search-clear"
          @click="$emit('update:search', '')"
          aria-label="Clear search"
        >
          <X :size="13" />
        </button>
      </div>
    </div>

    <div class="app-topbar-right">
      <button
        v-if="showTokens"
        class="app-nav-pill"
        @click="$emit('open-tokens')"
        title="Personal API Tokens"
      >
        <KeyRound :size="14" /> <span class="app-user-name">API Tokens</span>
      </button>
      <button
        v-if="isAdminView"
        class="app-nav-pill"
        @click="$emit('navigate-home')"
      >
        <LayoutGrid :size="14" /> <span>Workspace</span>
      </button>
      <button
        v-else-if="authStore.isAdmin"
        class="app-nav-pill app-nav-pill--accent"
        @click="$emit('navigate-admin')"
      >
        <Shield :size="14" /> <span>Admin</span>
      </button>

      <div class="app-user-pill">
        <div class="app-user-avatar">{{ authStore.user?.username?.[0]?.toUpperCase() }}</div>
        <span class="app-user-name">{{ authStore.user?.username }}</span>
      </div>

      <button class="app-nav-pill" @click="$emit('logout')" title="Sign Out">
        <LogOut :size="14" /> <span class="app-user-name">Sign Out</span>
      </button>
    </div>
  </header>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'
import { Menu, Search, X, Shield, LayoutGrid, LogOut, KeyRound } from 'lucide-vue-next'

defineProps({
  showMenuToggle: { type: Boolean, default: false },
  showSearch: { type: Boolean, default: false },
  showTokens: { type: Boolean, default: false },
  search: { type: String, default: '' },
  searchPlaceholder: { type: String, default: 'Search...' },
  badgeText: { type: String, default: '' },
  isAdminView: { type: Boolean, default: false },
})

defineEmits(['toggle-menu', 'update:search', 'navigate-home', 'navigate-admin', 'open-tokens', 'logout'])

const authStore = useAuthStore()
</script>
