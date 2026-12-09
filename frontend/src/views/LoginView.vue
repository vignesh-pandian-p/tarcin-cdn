<template>
  <div class="login-page">

    <!-- ===== LEFT PANEL — Brand / Company Info ===== -->
    <div class="login-left">
      <!-- Background grid overlay -->
      <div class="login-left-grid"></div>
      <!-- Glowing orbs -->
      <div class="orb orb-1"></div>
      <div class="orb orb-2"></div>

      <div class="login-left-content">
        <!-- Logo -->
        <div class="login-brand">
          <img src="/tarcin-cdn-logo.svg" alt="Tarcin" class="login-brand-img" />
          <span class="login-brand-name">TarcinCDN</span>
        </div>

        <!-- Hero text -->
        <div class="login-hero">
          <div class="login-tagline-chip">
            <Cpu :size="11" /> Deep-Tech · Robotics · AI
          </div>
          <h2 class="login-hero-title">
            Powering Assets<br/>for the<br/>
            <span class="login-hero-accent">Future of Tech</span>
          </h2>
          <p class="login-hero-desc">
            TarcinCDN is the internal media infrastructure of
            <strong>Tarcin Robotic</strong> — a pioneering deep-tech startup
            shaping the future of Robotics, IoT, AI, and EduTech worldwide.
          </p>
        </div>

        <!-- Feature pills -->
        <div class="login-features">
          <div class="login-feature-pill">
            <Zap :size="13" /> Lightning-fast delivery
          </div>
          <div class="login-feature-pill">
            <Shield :size="13" /> Secure & private
          </div>
          <div class="login-feature-pill">
            <Globe :size="13" /> tarcin.in
          </div>
        </div>

        <!-- Bottom company note -->
        <div class="login-company-note">
          <Bot :size="14" />
          Pioneering intelligent machines, IoT ecosystems & AI-powered educational platforms.
        </div>
      </div>
    </div>

    <!-- ===== RIGHT PANEL — Login Form ===== -->
    <div class="login-right">
      <div class="login-card">
        <!-- Card header -->
        <div class="login-card-header">
          <div class="login-card-icon">
            <LogIn :size="18" color="white" />
          </div>
          <div>
            <h1 class="login-card-title">Welcome back</h1>
            <p class="login-card-sub">Sign in to your workspace</p>
          </div>
        </div>

        <!-- Form -->
        <form @submit.prevent="handleLogin" class="login-form" novalidate>
          <div class="login-field">
            <label>Email address</label>
            <div class="login-input-wrap">
              <span class="login-input-icon"><Mail :size="15" /></span>
              <input
                v-model="form.email"
                type="email"
                placeholder="you@tarcin.in"
                required
                autocomplete="email"
                id="login-email"
              />
            </div>
          </div>

          <div class="login-field">
            <label>Password</label>
            <div class="login-input-wrap">
              <span class="login-input-icon"><Lock :size="15" /></span>
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="••••••••"
                required
                autocomplete="current-password"
                id="login-password"
              />
              <button type="button" class="login-eye-btn" @click="showPassword = !showPassword" tabindex="-1">
                <Eye v-if="!showPassword" :size="14" />
                <EyeOff v-else :size="14" />
              </button>
            </div>
          </div>

          <p v-if="error" class="login-error">
            <AlertCircle :size="13" /> {{ error }}
          </p>

          <button type="submit" class="login-submit-btn" :disabled="loading" id="login-submit">
            <span v-if="loading" class="login-spinner"></span>
            <LogIn v-else :size="15" />
            {{ loading ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <!-- Footer -->
        <p class="login-card-footer">
          <Lock :size="11" />
          Access is by invitation only. Contact your administrator.
        </p>
      </div>

      <!-- Bottom footer -->
      <div class="login-footer">
        <div class="login-footer-socials">
          <!-- Website -->
          <a href="https://tarcin.in" target="_blank" rel="noopener" class="login-footer-link" title="Website">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            tarcin.in
          </a>
          <!-- LinkedIn -->
          <a href="https://www.linkedin.com/company/tarcin-robotic-llp/" target="_blank" rel="noopener" class="login-footer-link" title="LinkedIn">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
            LinkedIn
          </a>
          <!-- YouTube -->
          <a href="https://www.youtube.com/@TarcinRobotic" target="_blank" rel="noopener" class="login-footer-link" title="YouTube">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="white"/></svg>
            YouTube
          </a>
        </div>
        <p class="login-footer-copy">
          © {{ new Date().getFullYear() }} Tarcin Robotic LLP · TarcinCDN
        </p>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../api/axios'
import {
  Mail, Lock, LogIn, AlertCircle, Eye, EyeOff,
  Zap, Shield, Globe, Cpu, Bot
} from 'lucide-vue-next'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const form = ref({ email: '', password: '' })
const error = ref('')
const loading = ref(false)
const showPassword = ref(false)

async function handleLogin() {
  error.value = ''
  loading.value = true
  try {
    const { data } = await api.post('/auth/login', form.value)
    authStore.setAuth(data.token, data.user)
    const redirectTarget = route.query?.redirect
    const isSafe = typeof redirectTarget === 'string' && redirectTarget.startsWith('/') && !redirectTarget.startsWith('//')
    router.push(isSafe ? redirectTarget : '/dashboard')
  } catch (err) {
    error.value = err.response?.data?.message || 'Login failed. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────────────────────────── */
.login-page {
  display: flex;
  min-height: 100vh;
  font-family: 'Inter', 'Plus Jakarta Sans', system-ui, sans-serif;
}

/* ─── LEFT PANEL ─────────────────────────────────────────────────────────────  */
.login-left {
  flex: 1.1;
  background: linear-gradient(145deg, #0055a5 0%, #0067b8 40%, #0a3d8c 100%);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 48px;
}

/* Subtle dot-grid overlay */
.login-left-grid {
  position: absolute; inset: 0;
  background-image: radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px);
  background-size: 28px 28px;
  pointer-events: none;
}

/* Glowing orbs */
.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  opacity: 0.35;
  pointer-events: none;
}
.orb-1 {
  width: 340px; height: 340px;
  background: #38bdf8;
  top: -80px; right: -80px;
}
.orb-2 {
  width: 260px; height: 260px;
  background: #818cf8;
  bottom: -60px; left: -60px;
}

.login-left-content {
  position: relative;
  z-index: 1;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  gap: 36px;
}

/* Brand */
.login-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
.login-brand-img {
  width: 36px;
  height: 36px;
  object-fit: contain;
  border-radius: 8px;
  flex-shrink: 0;
}
.login-brand-name {
  color: #fff;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
  font-family: 'Plus Jakarta Sans', sans-serif;
}

/* Hero */
.login-tagline-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255,255,255,0.14);
  border: 1px solid rgba(255,255,255,0.25);
  border-radius: 20px;
  color: rgba(255,255,255,0.9);
  font-size: 11px;
  font-weight: 700;
  padding: 4px 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  width: fit-content;
  margin-bottom: 16px;
}
.login-hero-title {
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 40px;
  font-weight: 800;
  color: #fff;
  line-height: 1.15;
  letter-spacing: -0.03em;
  margin: 0;
}
.login-hero-accent {
  background: linear-gradient(90deg, #7dd3fc, #c4b5fd);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.login-hero-desc {
  color: rgba(255,255,255,0.75);
  font-size: 14.5px;
  line-height: 1.65;
  margin: 16px 0 0;
}
.login-hero-desc strong { color: rgba(255,255,255,0.95); }

/* Feature pills */
.login-features {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.login-feature-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 20px;
  color: rgba(255,255,255,0.88);
  font-size: 12px;
  font-weight: 600;
  padding: 5px 14px;
  backdrop-filter: blur(6px);
}

/* Company note */
.login-company-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: rgba(255,255,255,0.55);
  font-size: 12.5px;
  line-height: 1.55;
  border-top: 1px solid rgba(255,255,255,0.12);
  padding-top: 24px;
}

/* ─── RIGHT PANEL ────────────────────────────────────────────────────────────  */
.login-right {
  flex: 0.9;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 40px;
  gap: 24px;
}

/* Card */
.login-card {
  width: 100%;
  max-width: 400px;
  background: #fff;
  border: 1px solid #dde3ee;
  border-radius: 16px;
  box-shadow: 0 4px 6px rgba(0,0,0,0.04), 0 12px 32px rgba(0,103,184,0.08);
  padding: 36px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

/* Card header */
.login-card-header {
  display: flex;
  align-items: center;
  gap: 14px;
}
.login-card-icon {
  width: 46px; height: 46px;
  background: linear-gradient(135deg, #0067b8, #0055a5);
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4px 12px rgba(0,103,184,0.3);
  flex-shrink: 0;
}
.login-card-title {
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 20px;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  letter-spacing: -0.02em;
}
.login-card-sub {
  font-size: 13px;
  color: #64748b;
  margin: 3px 0 0;
}

/* Form */
.login-form { display: flex; flex-direction: column; gap: 18px; }

.login-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.login-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: #374151;
  letter-spacing: 0.02em;
}

.login-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.login-input-icon {
  position: absolute;
  left: 12px;
  color: #94a3b8;
  display: flex;
  pointer-events: none;
}
.login-input-wrap input {
  width: 100%;
  border: 1.5px solid #dde3ee;
  border-radius: 8px;
  background: #f8fafc;
  color: #0f172a;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 13.5px;
  padding: 10px 38px 10px 36px;
  outline: none;
  transition: border-color 0.18s, box-shadow 0.18s, background 0.18s;
  box-sizing: border-box;
}
.login-input-wrap input:focus {
  border-color: #0067b8;
  background: #fff;
  box-shadow: 0 0 0 3px rgba(0,103,184,0.12);
}
.login-eye-btn {
  position: absolute;
  right: 10px;
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  padding: 4px;
  border-radius: 4px;
}
.login-eye-btn:hover { color: #0067b8; }

/* Error */
.login-error {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: #dc2626;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 7px;
  padding: 8px 12px;
  margin: 0;
}

/* Submit */
.login-submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  background: linear-gradient(135deg, #0067b8, #0055a5);
  color: #fff;
  border: none;
  border-radius: 9px;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 14px;
  font-weight: 700;
  padding: 12px;
  cursor: pointer;
  margin-top: 4px;
  transition: opacity 0.18s, box-shadow 0.18s, transform 0.12s;
  box-shadow: 0 4px 14px rgba(0,103,184,0.28);
}
.login-submit-btn:hover:not(:disabled) {
  opacity: 0.93;
  box-shadow: 0 6px 20px rgba(0,103,184,0.36);
  transform: translateY(-1px);
}
.login-submit-btn:disabled { opacity: 0.65; cursor: not-allowed; transform: none; }

/* Spinner */
.login-spinner {
  width: 15px; height: 15px;
  border: 2px solid rgba(255,255,255,0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Card footer */
.login-card-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #94a3b8;
  text-align: center;
  justify-content: center;
  border-top: 1px solid #f1f5f9;
  padding-top: 20px;
  margin: 0;
}

/* Bottom credit */
/* Footer */
.login-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.login-footer-socials {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}
.login-footer-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  text-decoration: none;
  color: #64748b;
  font-size: 12px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 20px;
  border: 1px solid #dde3ee;
  background: #fff;
  transition: all 0.18s;
}
.login-footer-link:hover {
  color: #0067b8;
  border-color: rgba(0, 103, 184, 0.35);
  background: #eef4fb;
}
.login-footer-copy {
  font-size: 11px;
  color: #94a3b8;
  text-align: center;
  margin: 0;
}

/* ─── Responsive ────────────────────────────────────────────────────────────── */
@media (max-width: 768px) {
  .login-page { flex-direction: column; }
  .login-left { padding: 36px 24px 32px; }
  .login-hero-title { font-size: 28px; }
  .login-right { padding: 32px 20px; }
  .login-card { padding: 28px 22px; }
}
</style>
