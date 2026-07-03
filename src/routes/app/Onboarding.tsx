import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'

export function AppOnboarding() {
  const { user, refreshProfile } = useAuth()
  const { t, lang, setLang } = useLang()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError('')
    setBusy(true)
    try {
      const { error: err } = await supabase
        .from('profiles')
        .update({ full_name: name.trim(), lang })
        .eq('id', user!.id)
      if (err) { setError(t('error.generic')); return }
      await refreshProfile()
      navigate('/app', { replace: true })
    } catch {
      setError(t('error.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'var(--tl)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem 1.25rem',
    }}>
      <div className="onboard-card" style={{ maxWidth: 420 }}>
        <div className="onboard-icon">🌿</div>
        <h1 className="onboard-title">{t('app.onboard.title')}</h1>
        <p className="onboard-sub">{t('app.onboard.sub')}</p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label">{t('app.onboard.name')}</label>
            <input
              className="form-input"
              type="text"
              placeholder={t('app.onboard.name.ph')}
              value={name}
              onChange={e => setName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
            {busy ? '⏳' : t('app.onboard.cta')}
          </button>
        </form>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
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
