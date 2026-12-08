"use client"
import ShieldIcon from '@mui/icons-material/Shield';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import BoltIcon from '@mui/icons-material/Bolt';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import RefreshIcon from '@mui/icons-material/Refresh';

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '../../../stores/useAuthStore'
import toast from 'react-hot-toast'
import api from '../../../api/axios'

import '../login.css'

export default function TwoFactorSetup() {
  const router = useRouter()
  const { tempToken, pendingUser, setAuth, clearPendingAuth } = useAuthStore()
  
  const [setupData, setSetupData] = useState(null)
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (!tempToken) {
      router.replace('/login')
      return
    }
    fetchSetupData()
  }, [tempToken])

  async function fetchSetupData() {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/2fa/setup', { tempToken })
      setSetupData(data)
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to initialize 2FA setup.'
      toast.error(msg)
      if (err.response?.status === 401) {
        clearPendingAuth()
        router.replace('/login')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    if (!otpCode || otpCode.length !== 6) {
      toast.error("Please enter a valid 6-digit code")
      return
    }
    
    setVerifying(true)
    try {
      const { data } = await api.post('/auth/2fa/verify-setup', { 
        tempToken, 
        otpCode 
      })
      setAuth(data.token, data.user)
localStorage.setItem('cdn_token', data.token)

toast.success("2FA enabled and setup complete!")
router.replace('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.message || 'Verification failed.'
      toast.error(msg)
    } finally {
      setVerifying(false)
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
            <img src="/tarcin-cdn-logo.svg" alt="Tarcin" className="login-brand-img" />
            <span className="login-brand-name">TarcinCDN</span>
          </div>

          <div className="login-hero">
            <div className="login-tagline-chip">
              <ShieldIcon sx={{ fontSize: 11 }} /> Multi-Factor Security
            </div>
            <h2 className="login-hero-title">
              Secure Your<br/>Digital<br/>
              <span className="login-hero-accent">Workspace</span>
            </h2>
            <p className="login-hero-desc">
              Protect your assets with industry-standard TOTP authentication. 
              Setting up 2FA adds a powerful layer of protection to your Tarcin Robotic account.
            </p>
          </div>

          <div className="login-features">
            <div className="login-feature-pill">
              <BoltIcon sx={{ fontSize: 13 }} /> Secure Assets
            </div>
            <div className="login-feature-pill">
              <ShieldIcon sx={{ fontSize: 13 }} /> Enterprise Grade
            </div>
          </div>

          <div className="login-company-note">
            <SmartToyIcon sx={{ fontSize: 14 }} />
            Mandatory security compliance for all Tarcin Robotic infrastructure.
          </div>
        </div>
      </div>

      <div className="login-right">
        <div className="login-card" style={{ maxWidth: '440px' }}>
          <div className="login-card-header">
            <div className="login-card-icon">
              <ShieldIcon sx={{ fontSize: 18, color: 'white' }} />
            </div>
            <div>
              <h1 className="login-card-title">Setup 2FA</h1>
              <p className="login-card-sub">Link your authenticator app</p>
            </div>
          </div>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '40px 0' }}>
              <span className="login-spinner" style={{ width: '30px', height: '30px' }}></span>
              <p style={{ fontSize: '14px', color: '#64748b' }}>Generating your secure key...</p>
            </div>
          ) : setupData ? (
            <div className="login-form">
              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                <div className="login-qr-wrap">
                  <img src={setupData.qrCode} alt="2FA QR Code" style={{ width: '180px', height: '180px', display: 'block' }} />
                </div>
                <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
                  Scan this QR code with <strong style={{ color: '#1e293b' }}>Google Authenticator</strong> or <strong style={{ color: '#1e293b' }}>Authy</strong>.
                </p>
              </div>

              <div className="login-field">
                <label>Manual Entry Key</label>
                <div className="login-input-wrap">
                  <span className="login-input-icon"><VpnKeyIcon sx={{ fontSize: 15 }} /></span>
                  <input 
                    readOnly 
                    value={setupData.manualKey} 
                    style={{ cursor: 'default', letterSpacing: '0.05em', fontWeight: '600' }}
                  />
                </div>
              </div>

              <form onSubmit={handleVerify} className="login-form">
                <div className="login-field">
                  <label>Verification Code</label>
                  <div className="login-input-wrap">
                    <span className="login-input-icon"><ShieldIcon sx={{ fontSize: 15 }} /></span>
                    <input 
                      type="text"
                      placeholder="Enter 6-digit code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <button type="submit" className="login-submit-btn" disabled={verifying}>
                  {verifying ? (
                    <span className="login-spinner"></span>
                  ) : (
                    <ArrowForwardIcon sx={{ fontSize: 15 }} />
                  )}
                  {verifying ? 'Verifying...' : 'Complete Setup'}
                </button>
              </form>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px' }}>
              <p style={{ color: '#dc2626', fontSize: '14px', marginBottom: '16px' }}>Failed to load setup data.</p>
              <button 
                onClick={fetchSetupData} 
                className="login-footer-link" 
                style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
              >
                <RefreshIcon sx={{ fontSize: 14,  marginRight: '8px'  }} /> Retry
              </button>
            </div>
          )}

          <p className="login-card-footer">
            Make sure you have your authenticator app ready.
          </p>
        </div>
      </div>
    </div>
  )
}