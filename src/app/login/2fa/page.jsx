"use client"
import ShieldIcon from '@mui/icons-material/Shield';
import BoltIcon from '@mui/icons-material/Bolt';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '../../../stores/useAuthStore'
import toast from 'react-hot-toast'
import api from '../../../api/axios'

import '../login.css'

export default function TwoFactorLogin() {
  const router = useRouter()

  const {
    tempToken,
    pendingUser,
    setAuth,
    clearPendingAuth
  } = useAuthStore()

  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!tempToken) {
      router.replace('/login')
    }
  }, [tempToken, router])

  const handle2FALogin = async (e) => {
    e.preventDefault()

    if (!otpCode || otpCode.length !== 6) {
      toast.error("Please enter a valid 6-digit code")
      return
    }

    setLoading(true)

    try {
      const { data } = await api.post('/auth/2fa/login', {
        tempToken,
        otpCode
      })

      // Save auth completely
      setAuth(data.token, data.user)

      // Extra safety
      localStorage.setItem('cdn_token', data.token)
      localStorage.setItem('cdn_user', JSON.stringify(data.user))

      clearPendingAuth()

      toast.success("Login successful!")

      // Allow state + localStorage to settle
      setTimeout(() => {
        router.replace('/dashboard')
      }, 150)

    } catch (err) {
      const msg =
        err.response?.data?.message || 'Login failed.'

      toast.error(msg)

      if (err.response?.status === 401) {
        clearPendingAuth()
        router.replace('/login')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-left">
        <div className="login-left-grid"></div>
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>

        <div className="login-left-content">
          <div className="login-brand">
            <img
              src="/tarcin-cdn-logo.svg"
              alt="Tarcin"
              className="login-brand-img"
            />
            <span className="login-brand-name">
              TarcinCDN
            </span>
          </div>

          <div className="login-hero">
            <div className="login-tagline-chip">
              <ShieldIcon sx={{ fontSize: 11 }} /> Multi-Factor Security
            </div>

            <h2 className="login-hero-title">
              Complete Your
              <br />
              Secure
              <br />
              <span className="login-hero-accent">
                Connection
              </span>
            </h2>

            <p className="login-hero-desc">
              Your account is protected by
              industry-standard 2FA.
            </p>
          </div>

          <div className="login-features">
            <div className="login-feature-pill">
              <BoltIcon sx={{ fontSize: 13 }} /> Secured Session
            </div>

            <div className="login-feature-pill">
              <ShieldIcon sx={{ fontSize: 13 }} /> Encrypted Access
            </div>
          </div>

          <div className="login-company-note">
            <SmartToyIcon sx={{ fontSize: 14 }} />
            Authenticating with Tarcin
            Robotic's Secure Gateway.
          </div>
        </div>
      </div>

      <div className="login-right">
        <div className="login-card">
          <div className="login-card-header">
            <div className="login-card-icon">
              <ShieldIcon sx={{ fontSize: 18, color: 'white' }} />
            </div>

            <div>
              <h1 className="login-card-title">
                Two-Factor Auth
              </h1>
              <p className="login-card-sub">
                Verification required
              </p>
            </div>
          </div>

          {pendingUser && (
            <div className="login-user-card">
              <div className="login-user-avatar">{pendingUser.username?.[0]?.toUpperCase()}</div>
              <div>
                <div className="login-user-name">{pendingUser.username}</div>
                <div className="login-user-email">{pendingUser.email}</div>
              </div>
            </div>
          )}

          <form
            onSubmit={handle2FALogin}
            className="login-form"
          >
            <div className="login-field">
              <label>
                Authentication Code
              </label>

              <div className="login-input-wrap">
                <input
                  type="text"
                  placeholder="6-digit code"
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(
                      e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 6)
                    )
                  }
                  required
                  autoFocus
                  style={{
                    letterSpacing: '0.3em',
                    textAlign: 'center'
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="login-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <span className="login-spinner"></span>
              ) : (
                <ArrowForwardIcon sx={{ fontSize: 15 }} />
              )}

              {loading
                ? 'Authenticating...'
                : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => { clearPendingAuth(); router.replace('/login') }}
            className="login-back-btn"
          >
            ← Back to login
          </button>
        </div>
      </div>
    </div>
  )
}