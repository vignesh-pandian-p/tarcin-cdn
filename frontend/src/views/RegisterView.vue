<template>
  <div class="auth-page">
    <div class="auth-card">
      <div class="brand">
        <div class="brand-icon">
          <ImageIcon color="white" :size="20" />
        </div>
        <h1>TarcinCDN</h1>
      </div>
      <p class="subtitle">Create your free workspace in seconds.</p>

      <form @submit.prevent="handleRegister" class="auth-form">
        <div class="form-group">
          <label>Username</label>
          <div class="input-wrap">
            <span class="input-icon"><User :size="14" /></span>
            <input v-model="form.username" type="text" placeholder="cooluser123" required minlength="3" autocomplete="username" />
          </div>
        </div>
        <div class="form-group">
          <label>Email</label>
          <div class="input-wrap">
            <span class="input-icon"><Mail :size="14" /></span>
            <input v-model="form.email" type="email" placeholder="you@example.com" required autocomplete="email" />
          </div>
        </div>
        <div class="form-group">
          <label>Password</label>
          <div class="input-wrap">
            <span class="input-icon"><Lock :size="14" /></span>
            <input v-model="form.password" type="password" placeholder="Min. 6 characters" required minlength="6" autocomplete="new-password" />
          </div>
        </div>

        <p v-if="error" class="error-msg">
          <AlertCircle :size="13" />
          {{ error }}
        </p>

        <button type="submit" class="btn-primary" :disabled="loading">
          <span v-if="loading" class="spinner"></span>
          <UserPlus v-else :size="15" />
          {{ loading ? 'Creating account...' : 'Create Account' }}
        </button>
      </form>

      <p class="auth-switch">
        Already have an account?
        <RouterLink to="/login">Sign in</RouterLink>
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../api/axios'
import { ImageIcon, User, Mail, Lock, UserPlus, AlertCircle } from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const form = ref({ username: '', email: '', password: '' })
const error = ref('')
const loading = ref(false)

async function handleRegister() {
  error.value = ''
  loading.value = true
  try {
    const { data } = await api.post('/auth/register', form.value)
    authStore.setAuth(data.token, data.user)
    router.push('/dashboard')
  } catch (err) {
    error.value = err.response?.data?.message || 'Registration failed. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>
