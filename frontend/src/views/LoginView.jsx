import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import toast from 'react-hot-toast'
import api from '../api/axios'
import {
  Mail, Lock, LogIn, AlertCircle, Eye, EyeOff,
  Zap, Shield, Globe, Cpu, Bot
} from 'lucide-react'
import './LoginView.css'

const LoginView = () => {
  const navigate = useNavigate()
  const { setAuth, setPendingAuth } = useAuthStore()
  
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      
      if (data.requires2FASetup) {
        setPendingAuth(data.tempToken, data.user)
        toast.success("Password verified. Please set up 2FA.")
        navigate('/login/2fa-setup')
        return
      }

      if (data.requires2FA) {
        setPendingAuth(data.tempToken, data.user)
        toast.success("Password verified. Please enter OTP.")
        navigate('/login/2fa')
        return
      }

      setAuth(data.token, data.user)
      toast.success("Login successful")
      navigate('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">

      {/* ===== LEFT PANEL — Brand / Company Info ===== */}
      <div className="login-left">
        {/* Background grid overlay */}
        <div className="login-left-grid"></div>
        {/* Glowing orbs */}
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>

        <div className="login-left-content">
          {/* Logo */}
          <div className="login-brand">
            <img src="/tarcin-cdn-logo.svg" alt="Tarcin" className="login-brand-img" />
            <span className="login-brand-name">TarcinCDN2</span>
          </div>

          {/* Hero text */}
          <div className="login-hero">
            <div className="login-tagline-chip">
              <Cpu size={11} /> Deep-Tech · Robotics · AI
            </div>
            <h2 className="login-hero-title">
              Powering Assets<br/>for the<br/>
              <span className="login-hero-accent">Future of Tech</span>
            </h2>
            <p className="login-hero-desc">
              TarcinCDN2 is the internal media infrastructure of
              <strong>Tarcin Robotic</strong> — a pioneering deep-tech startup
              shaping the future of Robotics, IoT, AI, and EduTech worldwide.
            </p>
          </div>

          {/* Feature pills */}
          <div className="login-features">
            <div className="login-feature-pill">
              <Zap size={13} /> Lightning-fast delivery
            </div>
            <div className="login-feature-pill">
              <Shield size={13} /> Secure & private
            </div>
            <div className="login-feature-pill">
              <Globe size={13} /> tarcin.in
            </div>
          </div>

          {/* Bottom company note */}
          <div className="login-company-note">
            <Bot size={14} />
            Pioneering intelligent machines, IoT ecosystems & AI-powered educational platforms.
          </div>
        </div>
      </div>

      {/* ===== RIGHT PANEL — Login Form ===== */}
      <div className="login-right">
        <div className="login-card">
          {/* Card header */}
          <div className="login-card-header">
            <div className="login-card-icon">
              <LogIn size={18} color="white" />
            </div>
            <div>
              <h1 className="login-card-title">Welcome back</h1>
              <p className="login-card-sub">Sign in to your workspace</p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="login-form" noValidate>
            <div className="login-field">
              <label>Email address</label>
              <div className="login-input-wrap">
                <span className="login-input-icon"><Mail size={15} /></span>
                <input
                  name="email"
                  value={form.email}
                  onChange={handleInputChange}
                  type="email"
                  placeholder="you@tarcin.in"
                  required
                  autoComplete="email"
                  id="login-email"
                />
              </div>
            </div>

            <div className="login-field">
              <label>Password</label>
              <div className="login-input-wrap">
                <span className="login-input-icon"><Lock size={15} /></span>
                <input
                  name="password"
                  value={form.password}
                  onChange={handleInputChange}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  id="login-password"
                />
                <button type="button" className="login-eye-btn" onClick={() => setShowPassword(!showPassword)} tabIndex="-1">
                  {!showPassword ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="login-error">
                <AlertCircle size={13} /> {error}
              </p>
            )}

            <button type="submit" className="login-submit-btn" disabled={loading} id="login-submit">
              {loading ? (
                <span className="login-spinner"></span>
              ) : (
                <LogIn size={15} />
              )}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Footer */}
          <p className="login-card-footer">
            <Lock size={11} />
            Access is by invitation only. Contact your administrator.
          </p>
        </div>

        {/* Bottom footer */}
        <div className="login-footer">
          <div className="login-footer-socials">
            {/* Website */}
            <a href="https://tarcin.in" target="_blank" rel="noopener noreferrer" className="login-footer-link" title="Website">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              tarcin.in
            </a>
            {/* LinkedIn */}
            <a href="https://www.linkedin.com/company/tarcin-robotic-llp/" target="_blank" rel="noopener noreferrer" className="login-footer-link" title="LinkedIn">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
              LinkedIn
            </a>
            {/* YouTube */}
            <a href="https://www.youtube.com/@TarcinRobotic" target="_blank" rel="noopener noreferrer" className="login-footer-link" title="YouTube">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="white"/></svg>
              YouTube
            </a>
          </div>
          <p className="login-footer-copy">
            © {new Date().getFullYear()} Tarcin Robotic LLP · TarcinCDN v3
          </p>
        </div>
      </div>

    </div>
  )
}

export default LoginView
