import { useState, FormEvent } from 'react'
import { Brain, Sparkles, Lock, Mail, User as UserIcon, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react'
import { loginUser, registerUser } from '../api'
import { User } from '../types'

interface AuthViewProps {
  onAuthSuccess: (user: User) => void
}

export default function AuthView({ onAuthSuccess }: AuthViewProps) {
  const [isRegister, setIsRegister] = useState(false)
  
  // Form states
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  
  // UI states
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  function resetForm() {
    setError(null)
    setSuccessMsg(null)
  }

  function toggleMode(registerMode: boolean) {
    resetForm()
    setIsRegister(registerMode)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (isRegister) {
      if (!name.trim()) {
        setError('Please enter your full name.')
        return
      }
      if (!email.trim() || !email.includes('@')) {
        setError('Please enter a valid email address.')
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }

      setLoading(true)
      try {
        const res = await registerUser(name.trim(), email.trim(), password, confirmPassword)
        setSuccessMsg(res.message || 'Account created successfully! Please log in.')
        setIsRegister(false)
        setPassword('')
        setConfirmPassword('')
      } catch (err: any) {
        setError(err.message || 'Registration failed. Please try again.')
      } finally {
        setLoading(false)
      }
    } else {
      if (!email.trim() || !password) {
        setError('Please enter your email and password.')
        return
      }

      setLoading(true)
      try {
        const res = await loginUser(email.trim(), password)
        onAuthSuccess(res.user)
      } catch (err: any) {
        setError(err.message || 'Invalid email or password.')
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo-icon">
            <Brain size={32} />
          </div>
          <h1>AXION AI</h1>
          <span className="auth-subtitle">Local-First Personal AI Assistant</span>
          <div className="auth-badge">
            <Sparkles size={12} />
            <span>OFFLINE-CAPABLE • PRIVATE & SECURE</span>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${!isRegister ? 'active' : ''}`}
            onClick={() => toggleMode(false)}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${isRegister ? 'active' : ''}`}
            onClick={() => toggleMode(true)}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="auth-alert error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert success">
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <div className="form-group">
              <label>Full Name</label>
              <div className="input-with-icon">
                <UserIcon size={18} className="field-icon" />
                <input
                  type="text"
                  placeholder="e.g. Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <div className="input-with-icon">
              <Mail size={18} className="field-icon" />
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-with-icon">
              <Lock size={18} className="field-icon" />
              <input
                type="password"
                placeholder={isRegister ? 'Minimum 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
              />
            </div>
          </div>

          {isRegister && (
            <div className="form-group">
              <label>Confirm Password</label>
              <div className="input-with-icon">
                <Lock size={18} className="field-icon" />
                <input
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? (
              <span>Processing…</span>
            ) : isRegister ? (
              <>
                <span>Register Account</span>
                <ArrowRight size={18} />
              </>
            ) : (
              <>
                <span>Sign In to AXION</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="auth-footer">
          {isRegister ? (
            <p>
              Already have an account?{' '}
              <button type="button" onClick={() => toggleMode(false)} className="text-link">
                Sign in here
              </button>
            </p>
          ) : (
            <p>
              Don't have an account yet?{' '}
              <button type="button" onClick={() => toggleMode(true)} className="text-link">
                Create one now
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
