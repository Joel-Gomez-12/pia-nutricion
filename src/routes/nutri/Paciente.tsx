import { useEffect, useState, FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { PlanEditor } from '../../components/nutri/PlanEditor'
import { ProgressTab } from '../../components/nutri/ProgressTab'
import type { PatientNote } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = 'perfil' | 'plan' | 'progreso' | 'notas'

interface PatientFull {
  id: string
  profile_id: string | null
  goal: string | null
  target_kcal: number | null
  weight_kg: number | null
  activity_level: string | null
  intolerances: string[]
  created_at: string
  profile: { full_name: string | null; email: string | null } | null
}

// ─── Constantes ───────────────────────────────────────────────────────────────

const INTOL_LABELS: Record<string, string> = {
  nolactose: 'Sin lactosa',
  nogluten: 'Sin gluten',
  nonuts: 'Sin frutos secos',
  noegg: 'Sin huevo',
  noseafood: 'Sin marisco',
  nosoy: 'Sin soja',
  vegetarian: 'Vegetariano',
  vegan: 'Vegano',
}

const INTOL_OPTIONS = Object.entries(INTOL_LABELS).map(([value, label]) => ({ value, label }))

const GOAL_OPTIONS = [
  'Perder grasa', 'Ganar masa muscular', 'Salud general',
  'Mantenimiento', 'Control glucémico', 'Otro',
]

const ACTIVITY_OPTIONS = [
  { value: 'sedentary',   label: 'Sedentario' },
  { value: 'light',       label: 'Ligero' },
  { value: 'moderate',    label: 'Moderado' },
  { value: 'active',      label: 'Activo' },
  { value: 'very_active', label: 'Muy activo' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string): string {
  return name.trim().split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
}
function weeksSince(iso: string): number {
  return Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / (7 * 86_400_000)) + 1)
}
function joinedMonth(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
}
function fmtNoteDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

// ─── Chat SVG icon ────────────────────────────────────────────────────────────
function IcChat() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
    </svg>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NutriPaciente() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab]         = useState<Tab>('perfil')
  const [patient, setPatient] = useState<PatientFull | null>(null)
  const [loading, setLoading] = useState(true)
  const [adh30, setAdh30]     = useState<number | null>(null)

  // Perfil edit
  const [editing,       setEditing]       = useState(false)
  const [goal,          setGoal]          = useState('')
  const [targetKcal,    setTargetKcal]    = useState('')
  const [weightKg,      setWeightKg]      = useState('')
  const [activityLevel, setActivityLevel] = useState('')
  const [intolerances,  setIntolerances]  = useState<string[]>([])
  const [saving,        setSaving]        = useState(false)
  const [saved,         setSaved]         = useState(false)

  // Notas
  const [notesList,    setNotesList]    = useState<PatientNote[]>([])
  const [newNote,      setNewNote]      = useState('')
  const [noteSaving,   setNoteSaving]   = useState(false)
  const [notesLoading, setNotesLoading] = useState(false)

  // ── sessionStorage para tab Ficha en el nav ──────────────────────────────────
  useEffect(() => {
    if (id) sessionStorage.setItem('pia_last_patient', id)
    loadPatient()
  }, [id])

  useEffect(() => {
    if (tab === 'notas' && id) loadNotes()
  }, [tab, id])

  // ── Data ─────────────────────────────────────────────────────────────────────

  async function loadPatient() {
    if (!id) return
    setLoading(true)

    const d30Str = new Date(Date.now() - 30 * 86_400_000).toISOString().split('T')[0]

    const [patRes, logsRes] = await Promise.all([
      supabase
        .from('patients')
        .select(`
          id, goal, target_kcal, weight_kg, activity_level,
          intolerances, created_at, profile_id,
          profile:profiles!patients_profile_id_fkey (full_name, email)
        `)
        .eq('id', id)
        .single(),
      supabase
        .from('daily_logs')
        .select('adherence')
        .eq('patient_id', id)
        .gte('date', d30Str),
    ])

    if (patRes.error || !patRes.data) { setLoading(false); return }

    const raw = patRes.data as any
    const p: PatientFull = {
      ...raw,
      profile: Array.isArray(raw.profile) ? (raw.profile[0] ?? null) : (raw.profile ?? null),
    }
    setPatient(p)
    setGoal(p.goal ?? '')
    setTargetKcal(p.target_kcal?.toString() ?? '')
    setWeightKg(p.weight_kg?.toString() ?? '')
    setActivityLevel(p.activity_level ?? '')
    setIntolerances(p.intolerances ?? [])

    const logs = logsRes.data ?? []
    if (logs.length > 0) {
      const avg = Math.round(
        logs.reduce((s: number, l: any) => s + (l.adherence ?? 0), 0) / logs.length
      )
      setAdh30(avg)
    } else {
      setAdh30(null)
    }

    setLoading(false)
  }

  async function loadNotes() {
    if (!id) return
    setNotesLoading(true)
    const { data } = await supabase
      .from('patient_notes')
      .select('*')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
    setNotesList(data ?? [])
    setNotesLoading(false)
  }

  // ── Actions ───────────────────────────────────────────────────────────────────

  function toggleIntol(val: string) {
    setIntolerances(prev =>
      prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]
    )
  }

  async function savePerfil(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setSaving(true)
    await supabase
      .from('patients')
      .update({
        goal: goal || null,
        target_kcal: targetKcal ? Number(targetKcal) : null,
        weight_kg: weightKg ? Number(weightKg) : null,
        activity_level: activityLevel || null,
        intolerances,
      })
      .eq('id', id)
    setSaving(false)
    setEditing(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
    await loadPatient()
  }

  async function saveNote(e: FormEvent) {
    e.preventDefault()
    if (!newNote.trim() || !id || !user) return
    setNoteSaving(true)
    await supabase
      .from('patient_notes')
      .insert({ patient_id: id, nutritionist_id: user.id, content: newNote.trim() })
    setNewNote('')
    await loadNotes()
    setNoteSaving(false)
  }

  // ── Loading / not found ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
        <div className="loading-spinner" />
      </div>
    )
  }

  if (!patient) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--mut)' }}>
        <p>Paciente no encontrado.</p>
        <button className="btn-ghost" style={{ width: 'auto', marginTop: 12 }}
          onClick={() => navigate('/nutri/pacientes')}>
          ← Volver
        </button>
      </div>
    )
  }

  const name = patient.profile?.full_name ?? 'Pendiente de acceso'
  const wk   = weeksSince(patient.created_at)

  const TABS: { key: Tab; label: string }[] = [
    { key: 'perfil',   label: 'Perfil' },
    { key: 'plan',     label: 'Plan' },
    { key: 'progreso', label: 'Progreso' },
    { key: 'notas',    label: 'Notas' },
  ]

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="pf-page">

      {/* ─── Hero ─────────────────────────────────────────────────────────── */}
      <div className="pf-hero">
        <div className="pf-hero-top">
          <button className="pf-back" onClick={() => navigate('/nutri/pacientes')}>
            ← Pacientes
          </button>
          <button
            className="pf-chat-btn"
            onClick={() => navigate(`/nutri/chat?patient=${id}`)}
            title="Enviar mensaje"
          >
            <IcChat />
          </button>
        </div>
        <h1 className="pf-hero-name">{name}</h1>
        <p className="pf-hero-sub">
          Semana {wk}{patient.goal ? ` · ${patient.goal}` : ''}
        </p>

        <div className="pf-tab-strip">
          {TABS.map(t => (
            <button
              key={t.key}
              className={`pf-tab${tab === t.key ? ' on' : ''}`}
              onClick={() => { setTab(t.key); setEditing(false) }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Content ──────────────────────────────────────────────────────── */}
      <div className="pf-content">

        {saved && <div className="alert-success">✅ Cambios guardados</div>}

        {/* ══ TAB: PERFIL ══════════════════════════════════════════════════ */}
        {tab === 'perfil' && !editing && (
          <>
            {/* Info card */}
            <div className="pf-info-card">
              <div className="pf-info-card-top">
                <div className="pf-avatar-lg">{initials(name)}</div>
                <div>
                  <p className="pf-info-name">{name}</p>
                  <p className="pf-info-since">Paciente desde {joinedMonth(patient.created_at)}</p>
                </div>
              </div>
              <div className="pf-card-stats">
                <div className="pf-card-stat">
                  <span className="pf-card-stat-val">
                    {adh30 !== null ? `${adh30}%` : '—'}
                  </span>
                  <span className="pf-card-stat-lbl">Adherencia</span>
                </div>
                <div className="pf-card-stat">
                  <span className="pf-card-stat-val">
                    {patient.weight_kg ? `${patient.weight_kg} kg` : '—'}
                  </span>
                  <span className="pf-card-stat-lbl">Peso</span>
                </div>
                <div className="pf-card-stat">
                  <span className="pf-card-stat-val">{wk}w</span>
                  <span className="pf-card-stat-lbl">Semanas</span>
                </div>
              </div>
              {patient.intolerances.length > 0 && (
                <div className="pf-card-intols">
                  {patient.intolerances.map(i => (
                    <span key={i} className="pf-card-intol">
                      🚫 {INTOL_LABELS[i] ?? i}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Datos personales */}
            <div>
              <p className="pf-section-title" style={{ marginBottom: 8 }}>Datos personales</p>
              <div className="pf-data-card">
                {patient.profile?.email && (
                  <div className="pf-data-row">
                    <span className="pf-data-lbl">Email</span>
                    <span className="pf-data-val">{patient.profile.email}</span>
                  </div>
                )}
                <div className="pf-data-row">
                  <span className="pf-data-lbl">Objetivo</span>
                  <span className="pf-data-val">{patient.goal ?? '—'}</span>
                </div>
                <div className="pf-data-row">
                  <span className="pf-data-lbl">Kcal diarias</span>
                  <span className="pf-data-val">
                    {patient.target_kcal
                      ? `${patient.target_kcal.toLocaleString('es-ES')} kcal`
                      : '—'}
                  </span>
                </div>
                <div className="pf-data-row">
                  <span className="pf-data-lbl">Actividad</span>
                  <span className="pf-data-val">
                    {ACTIVITY_OPTIONS.find(a => a.value === patient.activity_level)?.label
                      ?? patient.activity_level
                      ?? '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Intolerancias */}
            <div>
              <div className="pf-section-hdr" style={{ marginBottom: 10 }}>
                <p className="pf-section-title">Intolerancias</p>
                <button className="pf-add-intol-btn" onClick={() => setEditing(true)}>
                  + Añadir
                </button>
              </div>
              {patient.intolerances.length > 0 ? (
                <div className="pf-intol-tags">
                  {patient.intolerances.map(i => (
                    <span key={i} className="pf-intol-tag">
                      {INTOL_LABELS[i] ?? i}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="pf-no-intol">Sin intolerancias registradas</p>
              )}
            </div>

            {/* Botones */}
            <button className="pf-edit-btn" onClick={() => setEditing(true)}>
              ✎ Editar ficha
            </button>
            <button
              className="pf-msg-btn"
              onClick={() => navigate(`/nutri/chat?patient=${id}`)}
            >
              💬 Enviar mensaje
            </button>
          </>
        )}

        {/* ══ TAB: PERFIL EDIT ═════════════════════════════════════════════ */}
        {tab === 'perfil' && editing && (
          <form onSubmit={savePerfil} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <p className="pf-section-title">Editar ficha</p>
              <button
                type="button"
                onClick={() => setEditing(false)}
                style={{ background: 'none', border: 'none', color: 'var(--mut)', cursor: 'pointer', fontSize: 22 }}
              >
                ✕
              </button>
            </div>

            <div className="nutri-form-grid">
              <div className="form-field">
                <label className="form-label">Objetivo</label>
                <select className="form-input" value={goal} onChange={e => setGoal(e.target.value)}>
                  <option value="">Sin definir</option>
                  {GOAL_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Nivel de actividad</label>
                <select className="form-input" value={activityLevel} onChange={e => setActivityLevel(e.target.value)}>
                  <option value="">Sin definir</option>
                  {ACTIVITY_OPTIONS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Kcal objetivo / día</label>
                <input className="form-input" type="number" min={800} max={5000}
                  placeholder="1.600" value={targetKcal}
                  onChange={e => setTargetKcal(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Peso actual (kg)</label>
                <input className="form-input" type="number" min={30} max={300} step={0.1}
                  placeholder="65.0" value={weightKg}
                  onChange={e => setWeightKg(e.target.value)} />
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

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn-ghost"
                style={{ flex: 1 }}
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary"
                style={{ flex: 2 }}
                disabled={saving}
              >
                {saving ? '⏳ Guardando...' : '💾 Guardar cambios'}
              </button>
            </div>
          </form>
        )}

        {/* ══ TAB: PLAN ════════════════════════════════════════════════════ */}
        {tab === 'plan' && (
          <PlanEditor
            patientId={patient.id}
            patientKcal={patient.target_kcal ?? null}
            intolerances={patient.intolerances}
          />
        )}

        {/* ══ TAB: PROGRESO ════════════════════════════════════════════════ */}
        {tab === 'progreso' && (
          <ProgressTab
            patientId={patient.id}
            currentWeight={patient.weight_kg ?? null}
            createdAt={patient.created_at}
          />
        )}

        {/* ══ TAB: NOTAS ═══════════════════════════════════════════════════ */}
        {tab === 'notas' && (
          <>
            {/* Nueva nota */}
            <div>
              <p className="pf-section-title" style={{ marginBottom: 10 }}>Nueva nota</p>
              <form onSubmit={saveNote} className="pf-nota-section">
                <textarea
                  className="pf-nota-textarea"
                  placeholder="Observaciones clínicas sobre este paciente..."
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  rows={4}
                />
                <button
                  type="submit"
                  className="pf-nota-save-btn"
                  disabled={noteSaving || !newNote.trim()}
                >
                  {noteSaving ? 'Guardando...' : 'Guardar nota'}
                </button>
              </form>
            </div>

            {/* Historial */}
            <div>
              <p className="pf-section-title" style={{ marginBottom: 10 }}>Historial</p>
              {notesLoading ? (
                <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                  <div className="loading-spinner" />
                </div>
              ) : notesList.length === 0 ? (
                <p style={{ color: 'var(--mut)', fontSize: 14, textAlign: 'center', padding: '1rem 0' }}>
                  Aún no hay notas clínicas. Escribe la primera arriba.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {notesList.map(n => (
                    <div key={n.id} className="pf-nota-hist-item">
                      <span className="pf-nota-hist-date">{fmtNoteDate(n.created_at)}</span>
                      <p className="pf-nota-hist-text">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </div>
  )
}
