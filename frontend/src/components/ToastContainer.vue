<template>
  <div class="toast-stack" aria-live="polite" aria-atomic="true">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toastStore.toasts"
        :key="toast.id"
        class="toast-item"
        :class="`toast-item--${toast.type}`"
      >
        <CheckCircle2 v-if="toast.type === 'success'" :size="16" class="toast-icon" />
        <AlertCircle v-else-if="toast.type === 'error'" :size="16" class="toast-icon" />
        <Info v-else :size="16" class="toast-icon" />
        <span class="toast-msg">{{ toast.message }}</span>
        <button class="toast-close" @click="toastStore.dismiss(toast.id)" aria-label="Dismiss notification">
          <X :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { useToastStore } from '../stores/toast'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next'

const toastStore = useToastStore()
</script>
