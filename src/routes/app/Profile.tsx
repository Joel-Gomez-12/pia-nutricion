import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'
import type { Lang } from '../../lib/i18n'

// ─── Constants ────────────────────────────────────────────────────────────────

const INTOL_OPTIONS = [
  { value: 'nolactose',  label: 'Sin lactosa' },
  { value: 'nogluten',   label: 'Sin gluten' },
  { value: 'nonuts',     label: 'Sin frutos secos' },
  { value: 'noegg',      label: 'Sin huevo' },
  { value: 'noseafood',  label: 'Sin marisco' },
  { value: 'nosoy',      label: 'Sin soja' },
  { value: 'vegetarian', label: 'Vegetariana' },
  { value: 'vegan',      label: 'Vegana' },
]

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppProfile() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const { t, lang, setLang } = useLang()
  const navigate = useNavigate()

  const [name,         setName]         = useState(profile?.full_name ?? '')
  const [intolerances, setIntolerances] = useState<string[]>([])
  const [patientId,    setPatientId]    = useState<string | null>(null)
  const [saving,       setSaving]       = useState(false)
  const [saved,        setSaved]        = useState(false)

  // Password change
  const [newPw,     setNewPw]     = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwSaving,  setPwSaving]  = useState(false)
  const [pwMsg,     setPwMsg]     = useState<{ ok: boolean; text: string } | null>(null)

  // ── Init ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user) return

    // Sync lang from DB profile if it differs from localStorage
    if (profile?.lang === 'en' || profile?.lang === 'es') {
      if (profile.lang !== lang) setLang(profile.lang as Lang)
    }

    async function loadPatient() {
      const { data: pat } = await supabase
        .from('patients')
        .select('id, intolerances')
        .eq('profile_id', user!.id)
        .maybeSingle()

      if (pat) {
        setPatientId(pat.id)
        setIntolerances((pat.intolerances as string[]) ?? [])
      }
    }
    loadPatient()
  }, [user, profile])

  // Sync name when profile loads/refreshes
  useEffect(() => {
    if (profile?.full_name) setName(profile.full_name)
  }, [profile?.full_name])

  // ── Language — saves immediately to DB ────────────────────────────────────

  async function handleLangChange(newLang: Lang) {
    setLang(newLang) // updates LangContext + localStorage
    if (user) {
      await supabase.from('profiles').update({ lang: newLang }).eq('id', user.id)
    }
  }

  // ── Intolerance toggle ────────────────────────────────────────────────────

  function toggleIntol(val: string) {
    setIntolerances(prev =>
      prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]
    )
  }

  // ── Save name + intolerances ──────────────────────────────────────────────

  async function handleSave() {
    if (!user || saving) return
    setSaving(true)

    await supabase.from('profiles').update({ full_name: name.trim() || null }).eq('id', user.id)
    if (patientId) {
      await supabase.from('patients').update({ intolerances }).eq('id', patientId)
    }
    await refreshProfile()

    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  // ── Change password ───────────────────────────────────────────────────────

  async function handleChangePassword() {
    if (newPw.length < 6) {
      setPwMsg({ ok: false, text: 'La contraseña debe tener al menos 6 caracteres.' })
      return
    }
    if (newPw !== confirmPw) {
      setPwMsg({ ok: false, text: 'Las contraseñas no coinciden.' })
      return
    }
    setPwSaving(true)
    setPwMsg(null)
    const { error } = await supabase.auth.updateUser({ password: newPw })
    setPwSaving(false)
    if (error) {
      setPwMsg({ ok: false, text: error.message })
    } else {
      setNewPw('')
      setConfirmPw('')
      setPwMsg({ ok: true, text: '¡Contraseña guardada! Ya puedes entrar con email y contraseña.' })
      setTimeout(() => setPwMsg(null), 4000)
    }
  }

  // ── Sign out ──────────────────────────────────────────────────────────────

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="profil-page">

      {/* Hero */}
      <div className="profil-hero">
        <div className="profil-avatar">{initials(profile?.full_name)}</div>
        <div className="profil-hero-name">{profile?.full_name ?? t('nav.profile')}</div>
        <div className="profil-hero-sub">{lang === 'es' ? 'Paciente' : 'Patient'}</div>
      </div>

      <div className="profil-body">

        {/* Nombre */}
        <div className="profil-section">
          <p className="profil-section-title">{t('profile.name')}</p>
          <input
            className="form-input"
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={t('profile.name.ph')}
            maxLength={120}
          />
        </div>

        {/* Idioma */}
        <div className="profil-section">
          <p className="profil-section-title">{t('profile.lang')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['es', 'en'] as const).map(l => (
              <button
                key={l}
                className={`mode-btn${lang === l ? ' on' : ''}`}
                style={{ flex: 1, padding: '9px 0' }}
                onClick={() => handleLangChange(l)}
              >
                {l === 'es' ? '🇪🇸 Español' : '🇬🇧 English'}
              </button>
            ))}
          </div>
        </div>

        {/* Intolerancias */}
        <div className="profil-section">
          <p className="profil-section-title">{t('profile.intolerances')}</p>
          <p className="profil-section-sub">{t('profile.intolerances.sub')}</p>
          <div className="intol-picker">
            {INTOL_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className={`intol-opt${intolerances.includes(opt.value) ? ' on' : ''}`}
                onClick={() => toggleIntol(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Contraseña */}
        <div className="profil-section">
          <p className="profil-section-title">🔑 Establece tu contraseña</p>
          <p className="profil-section-sub">Así podrás entrar con email y contraseña sin esperar un enlace.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <input
              className="form-input"
              type="password"
              placeholder="Nueva contraseña (mín. 6 caracteres)"
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              autoComplete="new-password"
            />
            <input
              className="form-input"
              type="password"
              placeholder="Repite la contraseña"
              value={confirmPw}
              onChange={e => setConfirmPw(e.target.value)}
              autoComplete="new-password"
            />
            {pwMsg && (
              <div className={pwMsg.ok ? 'alert-success' : 'alert-error'} style={{ marginBottom: 0 }}>
                {pwMsg.ok ? '✅' : '⚠️'} {pwMsg.text}
              </div>
            )}
            <button
              className="btn-primary"
              onClick={handleChangePassword}
              disabled={pwSaving || !newPw || !confirmPw}
              style={{ marginTop: 2 }}
            >
              {pwSaving ? '⏳ Guardando...' : 'Cambiar contraseña'}
            </button>
          </div>
        </div>

        {/* Guardar */}
        <div className="profil-save-row">
          <button
            className="btn-primary"
            onClick={handleSave}
            disabled={saving}
            style={{ flex: 1 }}
          >
            {saving ? '⏳ Guardando...' : t('profile.save')}
          </button>
          {saved && <span className="profil-saved-badge">{t('profile.saved')}</span>}
        </div>

        {/* Progreso */}
        <div className="profil-section">
          <button className="profil-prog-card" onClick={() => navigate('/app/progreso')}>
            <span className="profil-prog-icon">📈</span>
            <div className="profil-prog-info">
              <div className="profil-prog-label">{t('profile.progress')}</div>
              <div className="profil-prog-sub">{t('profile.progress.sub')}</div>
            </div>
            <span className="profil-prog-arrow">›</span>
          </button>
        </div>

        {/* Cerrar sesión */}
        <button
          className="btn-ghost"
          onClick={handleSignOut}
          style={{ width: '100%', color: 'var(--ckk)', borderColor: 'rgba(192,99,58,.3)', marginTop: 4 }}
        >
          🚪 {t('nav.logout')}
        </button>

      </div>
    </div>
  )
}
