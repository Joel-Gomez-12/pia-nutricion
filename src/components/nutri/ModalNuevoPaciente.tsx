import { useState, FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useLang } from '../../context/LangContext'

const INTOL_OPTIONS = [
  { value: 'nolactose', label: 'Sin lactosa' },
  { value: 'nogluten',  label: 'Sin gluten' },
  { value: 'nonuts',    label: 'Sin frutos secos' },
  { value: 'noegg',     label: 'Sin huevo' },
  { value: 'noseafood', label: 'Sin marisco' },
  { value: 'nosoy',     label: 'Sin soja' },
  { value: 'vegetarian',label: 'Vegetariano' },
  { value: 'vegan',     label: 'Vegano' },
]

const GOAL_OPTIONS = [
  'Perder grasa',
  'Ganar masa muscular',
  'Salud general',
  'Mantenimiento',
  'Control glucémico',
  'Otro',
]

const ACTIVITY_OPTIONS = [
  { value: 'sedentary', label: 'Sedentario (sin ejercicio)' },
  { value: 'light',     label: 'Ligero (1-2 días/sem)' },
  { value: 'moderate',  label: 'Moderado (3-5 días/sem)' },
  { value: 'active',    label: 'Activo (6-7 días/sem)' },
  { value: 'very_active',label: 'Muy activo (doble sesión)' },
]

interface Props {
  onClose: () => void
  onCreated: () => void
}

export function ModalNuevoPaciente({ onClose, onCreated }: Props) {
  const { t } = useLang()

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [goal, setGoal] = useState('')
  const [targetKcal, setTargetKcal] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [activityLevel, setActivityLevel] = useState('')
  const [intolerances, setIntolerances] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  function toggleIntol(val: string) {
    setIntolerances(prev =>
      prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim() || !fullName.trim()) return
    setError('')
    setBusy(true)

    try {
      const { data, error: fnError } = await supabase.functions.invoke('invite-patient', {
        body: {
          email: email.trim().toLowerCase(),
          full_name: fullName.trim(),
          goal: goal || null,
          target_kcal: targetKcal ? Number(targetKcal) : null,
          weight_kg: weightKg ? Number(weightKg) : null,
          activity_level: activityLevel || null,
          intolerances,
        },
      })

      if (fnError) {
        // Extract the real error message from the Edge Function response body
        let msg = t('error.generic')
        try {
          const body = await (fnError as any).context?.json?.()
          msg = body?.error ?? fnError.message
        } catch {
          msg = fnError.message
        }
        setError(msg)
        return
      }

      if (data?.error) {
        setError(data.error)
        return
      }

      setSuccess(true)
      setTimeout(() => {
        onCreated()
        onClose()
      }, 1500)
    } catch {
      setError(t('error.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">Nuevo paciente</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>

        {success ? (
          <div className="alert-success" style={{ margin: 0 }}>
            ✅ Invitación enviada a <strong>{email}</strong>. El paciente recibirá un enlace de acceso.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="modal-body">
            {error && <div className="alert-error">{error}</div>}

            <div className="modal-row-2">
              <div className="form-field">
                <label className="form-label">Nombre completo *</label>
                <input className="form-input" type="text" placeholder="María García"
                  value={fullName} onChange={e => setFullName(e.target.value)} required />
              </div>
              <div className="form-field">
                <label className="form-label">Email *</label>
                <input className="form-input" type="email" placeholder="maria@email.com"
                  value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
            </div>

            <div className="modal-row-2">
              <div className="form-field">
                <label className="form-label">Objetivo</label>
                <select className="form-input" value={goal} onChange={e => setGoal(e.target.value)}>
                  <option value="">Selecciona...</option>
                  {GOAL_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Nivel de actividad</label>
                <select className="form-input" value={activityLevel} onChange={e => setActivityLevel(e.target.value)}>
                  <option value="">Selecciona...</option>
                  {ACTIVITY_OPTIONS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
            </div>

            <div className="modal-row-2">
              <div className="form-field">
                <label className="form-label">Kcal objetivo</label>
                <input className="form-input" type="number" placeholder="1.600"
                  min={800} max={5000} value={targetKcal} onChange={e => setTargetKcal(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Peso actual (kg)</label>
                <input className="form-input" type="number" placeholder="65.0"
                  min={30} max={300} step={0.1} value={weightKg} onChange={e => setWeightKg(e.target.value)} />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Intolerancias / restricciones</label>
              <div className="intol-picker">
                {INTOL_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`intol-opt${intolerances.includes(opt.value) ? ' on' : ''}`}
                    onClick={() => toggleIntol(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-ghost" style={{ maxWidth: 120 }} onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={busy || !email || !fullName}>
                {busy ? '⏳ Enviando...' : '✉️ Invitar paciente'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
