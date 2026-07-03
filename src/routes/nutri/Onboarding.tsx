import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'

export function NutriOnboarding() {
  const { user, refreshProfile } = useAuth()
  const { t } = useLang()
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
      // 1. Create the clinic
      const { data: clinic, error: clinicErr } = await supabase
        .from('clinics')
        .insert({ name: name.trim(), owner_id: user!.id })
        .select('id')
        .single()

      if (clinicErr || !clinic) {
        setError(t('error.generic'))
        return
      }

      // 2. Link profile to clinic + set role to nutritionist
      const { error: profileErr } = await supabase
        .from('profiles')
        .update({ clinic_id: clinic.id, role: 'nutritionist' })
        .eq('id', user!.id)

      if (profileErr) {
        setError(t('error.generic'))
        return
      }

      // 3. Refresh auth context so Layout re-reads the profile
      await refreshProfile()
      navigate('/nutri', { replace: true })
    } catch {
      setError(t('error.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="onboard-wrap">
      <div className="onboard-card">
        <div className="onboard-icon">🏥</div>
        <h1 className="onboard-title">{t('nutri.onboard.title')}</h1>
        <p className="onboard-sub">{t('nutri.onboard.sub')}</p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label">{t('nutri.onboard.name')}</label>
            <input
              className="form-input"
              type="text"
              placeholder={t('nutri.onboard.name.ph')}
              value={name}
              onChange={e => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
            {busy ? '⏳' : t('nutri.onboard.cta')}
          </button>
        </form>
      </div>
    </div>
  )
}
