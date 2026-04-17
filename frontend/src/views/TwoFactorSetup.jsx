import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import toast from 'react-hot-toast'
import api from '../api/axios'
import { 
  ShieldCheck, Key, ArrowRight, RefreshCw, Cpu, Zap, Shield, Globe, Bot 
} from 'lucide-react'
import './LoginView.css'

const TwoFactorSetup = () => {
  const navigate = useNavigate()
  const { tempToken, pendingUser, setAuth, clearPendingAuth } = useAuthStore()
  
  const [setupData, setSetupData] = useState(null)
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (!tempToken) {
      navigate('/login')
      return
    }
    fetchSetupData()
  }, [tempToken])

  const fetchSetupData = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/2fa/setup', { tempToken })
      setSetupData(data)
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to initialize 2FA setup.'
      toast.error(msg)
      if (err.response?.status === 401) {
        clearPendingAuth()
        navigate('/login')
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
      toast.success("2FA enabled and setup complete!")
      navigate('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.message || 'Verification failed.'
      toast.error(msg)
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div className="login-page">
      {/* ===== LEFT PANEL ===== */}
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
              <Shield size={11} /> Multi-Factor Security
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
              <Zap size={13} /> Secure Assets
            </div>
            <div className="login-feature-pill">
              <Shield size={13} /> Enterprise Grade
            </div>
          </div>

          <div className="login-company-note">
            <Bot size={14} />
            Mandatory security compliance for all Tarcin Robotic infrastructure.
          </div>
        </div>
      </div>

      {/* ===== RIGHT PANEL ===== */}
      <div className="login-right">
        <div className="login-card" style={{ maxWidth: '440px' }}>
          <div className="login-card-header">
            <div className="login-card-icon">
              <ShieldCheck size={18} color="white" />
            </div>
            <div>
              <h1 className="login-card-title">Setup 2FA</h1>
              <p className="login-card-sub">Link your authenticator app</p>
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '40px 0' }}>
              <span className="login-spinner" style={{ borderTopColor: '#0067b8', width: '30px', height: '30px' }}></span>
              <p style={{ fontSize: '14px', color: '#64748b' }}>Generating your secure key...</p>
            </div>
          ) : setupData ? (
            <div className="login-form">
              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                <div style={{ 
                  background: '#fff', 
                  padding: '12px', 
                  borderRadius: '12px', 
                  border: '1.5px solid #dde3ee',
                  display: 'inline-block',
                  marginBottom: '16px'
                }}>
                  <img src={setupData.qrCode} alt="2FA QR Code" style={{ width: '180px', height: '180px', display: 'block' }} />
                </div>
                <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.5' }}>
                  Scan this QR code with <strong>Google Authenticator</strong> or <strong>Authy</strong>.
                </p>
              </div>

              <div className="login-field">
                <label>Manual Entry Key</label>
                <div className="login-input-wrap">
                  <span className="login-input-icon"><Key size={15} /></span>
                  <input 
                    readOnly 
                    value={setupData.manualKey} 
                    style={{ background: '#f1f5f9', cursor: 'default', letterSpacing: '0.05em', fontWeight: '600' }}
                  />
                </div>
              </div>

              <form onSubmit={handleVerify} className="login-form">
                <div className="login-field">
                  <label>Verification Code</label>
                  <div className="login-input-wrap">
                    <span className="login-input-icon"><ShieldCheck size={15} /></span>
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
                    <ArrowRight size={15} />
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
                <RefreshCw size={14} style={{ marginRight: '8px' }} /> Retry
              </button>
            </div>
          )}

          <p className="login-card-footer" style={{ borderTop: 'none', paddingTop: 0 }}>
            Make sure you have your authenticator app ready.
          </p>
        </div>
      </div>
    </div>
  )
}

export default TwoFactorSetup
