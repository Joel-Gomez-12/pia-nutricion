import { useState, FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'
import { LoadingScreen } from '../../components/LoadingScreen'

type Mode = 'password' | 'magic'

export function Login() {
  const { user, profile, loading } = useAuth()
  const { lang, setLang, t } = useLang()

  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  // Already logged in → redirect
  if (loading) return <LoadingScreen />
  if (user && profile) {
    if (profile.role === 'nutritionist') return <Navigate to="/nutri" replace />
    return <Navigate to="/app" replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)

    try {
      if (mode === 'password') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) setError(t('login.error'))
        // On success, onAuthStateChange fires → AuthContext updates → Navigate rerenders
      } else {
        const redirectTo = `${window.location.origin}/auth/callback`
        const { error: err } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
        if (err) setError(t('login.error.generic'))
        else setSent(true)
      }
    } catch {
      setError(t('login.error.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dark-bg">
      {/* Top bar */}
      <div className="desktop-bar">
        <div>
          <div className="d-logo">PIA<span>·</span></div>
          <div className="d-tag">NUTRICIÓN</div>
        </div>
        <div className="d-right">
          <button className="lang-btn" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>
            {lang === 'es' ? 'EN' : 'ES'}
          </button>
        </div>
      </div>

      {/* Card */}
      <div className="login-card">
        <div className="login-logo">
          PIA<span className="login-logo-dot">·</span>
        </div>
        <p className="login-tagline">{t('login.subtitle')}</p>

        {/* Mode toggle: contraseña / enlace mágico */}
        <div className="mode-toggle">
          <button
            type="button"
            className={`mode-btn ${mode === 'password' ? 'on' : ''}`}
            onClick={() => { setMode('password'); setError(''); setSent(false) }}
          >
            🔑 {t('login.cta')}
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === 'magic' ? 'on' : ''}`}
            onClick={() => { setMode('magic'); setError(''); setSent(false) }}
          >
            ✉️ {t('login.magic')}
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {sent ? (
          <div className="alert-success">
            ✅ {t('login.magic.sent')}
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label">{t('login.email')}</label>
              <input
                className="form-input"
                type="email"
                placeholder="hola@clinica.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            {mode === 'password' && (
              <div className="form-field">
                <label className="form-label">{t('login.password')}</label>
                <input
                  className="form-input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={busy} style={{ marginTop: 8 }}>
              {busy ? '⏳' : mode === 'password' ? t('login.cta') : t('login.magic')}
            </button>
          </form>
        )}

        {/* Registro nutricionista */}
        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--mut)' }}>
          ¿Eres nutricionista?{' '}
          <Link to="/register" style={{ color: 'var(--tl)', fontWeight: 600 }}>
            Crear cuenta
          </Link>
        </p>

        {/* Lang toggle for mobile */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
          <button
            style={{ background: 'none', border: 'none', color: 'var(--mut)', fontSize: 12, cursor: 'pointer' }}
            onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
          >
            {lang === 'es' ? 'Switch to English' : 'Cambiar a Español'}
          </button>
        </div>
      </div>
    </div>
  )
}
