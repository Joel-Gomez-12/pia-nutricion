import { useState, FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { LoadingScreen } from '../../components/LoadingScreen'

export function Register() {
  const { user, profile, loading } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [busy,     setBusy]     = useState(false)
  const [error,    setError]    = useState('')
  const [sent,     setSent]     = useState(false)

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
      const { error: err } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName.trim(), role: 'nutritionist' },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (err) { setError(err.message); return }
      setSent(true)
    } catch {
      setError('Error al crear la cuenta. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="dark-bg">
        <div className="login-card">
          <div className="login-logo">PIA<span className="login-logo-dot">·</span></div>
          <p className="login-tagline">Ya casi está</p>
          <div className="alert-success" style={{ marginBottom: 0 }}>
            ✅ Revisa tu email <strong>{email}</strong> y haz click en el enlace de confirmación para activar tu cuenta.
          </div>
          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--mut)' }}>
            <Link to="/login" style={{ color: 'var(--tl)', fontWeight: 600 }}>← Volver al inicio de sesión</Link>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="dark-bg">
      {/* Top bar */}
      <div className="desktop-bar">
        <div>
          <div className="d-logo">PIA<span>·</span></div>
          <div className="d-tag">NUTRICIÓN</div>
        </div>
      </div>

      <div className="login-card">
        <div className="login-logo">PIA<span className="login-logo-dot">·</span></div>
        <p className="login-tagline">Crea tu cuenta de nutricionista</p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label">Nombre completo</label>
            <input
              className="form-input"
              type="text"
              placeholder="Rebeca García"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              required
              autoFocus
              autoComplete="name"
            />
          </div>

          <div className="form-field">
            <label className="form-label">Email profesional</label>
            <input
              className="form-input"
              type="email"
              placeholder="rebeca@clinica.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="form-field">
            <label className="form-label">
              Contraseña <span className="form-label-hint">(mín. 6 caracteres)</span>
            </label>
            <input
              className="form-input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={busy || !fullName.trim() || !email.trim() || password.length < 6}
            style={{ marginTop: 8 }}
          >
            {busy ? '⏳ Creando cuenta...' : 'Crear cuenta'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--mut)' }}>
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" style={{ color: 'var(--tl)', fontWeight: 600 }}>
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
