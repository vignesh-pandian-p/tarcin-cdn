import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/useAuthStore'
import toast from 'react-hot-toast'
import api from '../api/axios'
import { 
  ShieldCheck, ArrowRight, User, Cpu, Zap, Shield, Globe, Bot 
} from 'lucide-react'
import './LoginView.css'

const TwoFactorLogin = () => {
  const navigate = useNavigate()
  const { tempToken, pendingUser, setAuth, clearPendingAuth } = useAuthStore()
  
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!tempToken) {
      navigate('/login')
    }
  }, [tempToken])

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
      setAuth(data.token, data.user)
      toast.success("Login successful!")
      navigate('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed.'
      toast.error(msg)
      if (err.response?.status === 401) {
        clearPendingAuth()
        navigate('/login')
      }
    } finally {
      setLoading(false)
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
              Complete Your<br/>Secure<br/>
              <span className="login-hero-accent">Connection</span>
            </h2>
            <p className="login-hero-desc">
              Your account is protected by industry-standard 2FA. 
              Please enter the code from your authenticator app to continue to your TarcinCDN workspace.
            </p>
          </div>

          <div className="login-features">
            <div className="login-feature-pill">
              <Zap size={13} /> Secured Session
            </div>
            <div className="login-feature-pill">
              <Shield size={13} /> Encrypted Access
            </div>
          </div>

          <div className="login-company-note">
            <Bot size={14} />
            Authenticating with Tarcin Robotic's Secure Gateway.
          </div>
        </div>
      </div>

      {/* ===== RIGHT PANEL ===== */}
      <div className="login-right">
        <div className="login-card">
          <div className="login-card-header">
            <div className="login-card-icon">
              <ShieldCheck size={18} color="white" />
            </div>
            <div>
              <h1 className="login-card-title">Two-Factor Auth</h1>
              <p className="login-card-sub">Verification required</p>
            </div>
          </div>

          {pendingUser && (
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '12px', 
              padding: '12px', 
              background: '#f8fafc',
              borderRadius: '10px',
              border: '1px solid #e2e8f0'
            }}>
              <div style={{ 
                width: '32px', 
                height: '32px', 
                borderRadius: '50%', 
                background: '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b'
              }}>
                <User size={16} />
              </div>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <p style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a', margin: 0 }}>{pendingUser.username}</p>
                <p style={{ fontSize: '11px', color: '#64748b', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden' }}>{pendingUser.email}</p>
              </div>
            </div>
          )}

          <form onSubmit={handle2FALogin} className="login-form">
            <div className="login-field">
              <label>Authentication Code</label>
              <div className="login-input-wrap">
                <span className="login-input-icon"><ShieldCheck size={15} /></span>
                <input 
                  type="text"
                  placeholder="6-digit code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  autoFocus
                  style={{ letterSpacing: '0.3em', textAlign: 'center', paddingLeft: '12px' }}
                />
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? (
                <span className="login-spinner"></span>
              ) : (
                <ArrowRight size={15} />
              )}
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <button 
            type="button" 
            onClick={() => { clearPendingAuth(); navigate('/login'); }}
            className="login-card-footer"
            style={{ 
              border: 'none', 
              background: 'none', 
              width: '100%', 
              cursor: 'pointer',
              color: '#0067b8',
              fontWeight: '600'
            }}
          >
            Back to login
          </button>
        </div>
      </div>
    </div>
  )
}

export default TwoFactorLogin
