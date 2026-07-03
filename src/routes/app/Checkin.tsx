import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

// ─── Constants ────────────────────────────────────────────────────────────────

const CHECK_ITEMS = [
  { key: 'desayuno',    label: 'Desayuno',                   icon: '🍳' },
  { key: 'media',       label: 'Media mañana',               icon: '🥪' },
  { key: 'comida',      label: 'Comida',                     icon: '🥗' },
  { key: 'merienda',    label: 'Merienda',                   icon: '🍎' },
  { key: 'cena',        label: 'Cena',                       icon: '🍌' },
  { key: 'ejercicio',   label: 'Ejercicio (paseo o rutina)', icon: '🏃' },
  { key: 'tratamiento', label: 'Tratamiento del día',        icon: '💊' },
  { key: 'agua',        label: 'Objetivo de agua',           icon: '💧' },
] as const

const MOODS = [
  { value: 1, emoji: '😔' },
  { value: 2, emoji: '😐' },
  { value: 3, emoji: '🙂' },
  { value: 4, emoji: '😄' },
] as const

const WEEK_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

type CheckKey = typeof CHECK_ITEMS[number]['key']
type PageState = 'checking' | 'already_done' | 'form' | 'success'

interface WeekDay {
  date: string
  label: string
  done: boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getYesterday(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toISOString().split('T')[0]
}

function fmtDate(ds: string): string {
  return new Date(ds + 'T12:00:00')
    .toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
}

function calcAdherence(details: Record<CheckKey, boolean>): number {
  const done = Object.values(details).filter(Boolean).length
  return Math.round((done / CHECK_ITEMS.length) * 100)
}

function calcStreak(logs: { date: string; adherence: number | null }[]): number {
  const goodDates = new Set(logs.filter(l => (l.adherence ?? 0) > 0).map(l => l.date))
  const cur = new Date()
  cur.setDate(cur.getDate() - 1)
  let streak = 0
  for (let i = 0; i < 90; i++) {
    const ds = cur.toISOString().split('T')[0]
    if (goodDates.has(ds)) { streak++; cur.setDate(cur.getDate() - 1) }
    else break
  }
  return streak
}

// Returns Mon–Sun of current week as ISO date strings
function getCurrentWeekDates(): { date: string; label: string }[] {
  const today = new Date()
  const dow = today.getDay() // 0=Sun
  const monday = new Date(today)
  monday.setDate(today.getDate() - (dow === 0 ? 6 : dow - 1))
  return WEEK_LABELS.map((label, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return { date: d.toISOString().split('T')[0], label }
  })
}

function motivTitle(adh: number): string {
  if (adh === 100) return '¡Día perfecto! Sigue así'
  if (adh >= 75)   return '¡Muy bien! Hoy a por otro gran día'
  if (adh >= 50)   return '¡Bien! Hoy a por un poco más'
  if (adh >= 25)   return 'No pasa nada, sigue intentándolo'
  return 'Lo importante es haberlo registrado'
}

function adhClass(adh: number) {
  return adh >= 75 ? 'hi' : adh >= 50 ? 'mid' : 'lo'
}

const EMPTY: Record<CheckKey, boolean> = {
  desayuno: false, media: false, comida: false, merienda: false,
  cena: false, ejercicio: false, tratamiento: false, agua: false,
}

// ─── Circular progress SVG ────────────────────────────────────────────────────

function CircleProgress({ pct }: { pct: number }) {
  const r = 54
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - pct / 100)
  return (
    <svg viewBox="0 0 140 140" width="160" height="160" aria-label={`${pct}% completado`}>
      {/* Track */}
      <circle cx="70" cy="70" r={r} fill="none" stroke="#E0EDE0" strokeWidth="11" />
      {/* Progress arc */}
      <circle
        cx="70" cy="70" r={r}
        fill="none"
        stroke="var(--tl)"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 70 70)"
        style={{ transition: 'stroke-dashoffset .9s ease' }}
      />
      {/* Center */}
      <text x="70" y="63" textAnchor="middle" fill="var(--tld)"
        fontSize="30" fontWeight="900" fontFamily="'Playfair Display', serif">
        {pct}%
      </text>
      <text x="70" y="80" textAnchor="middle" fill="var(--mut)"
        fontSize="10" fontWeight="700" letterSpacing="0.1em">
        AYER
      </text>
    </svg>
  )
}

// ─── Hero header ──────────────────────────────────────────────────────────────

function CkHero({ subtitle, onBack }: { subtitle: string; onBack: () => void }) {
  return (
    <div className="ck-hero">
      <button className="ck-hero-back" onClick={onBack}>‹ Inicio</button>
      <p className="ck-hero-kicker">CHECK-IN DE AYER</p>
      <h1 className="ck-hero-title">¿Cómo fue ayer?</h1>
      <p className="ck-hero-sub">{subtitle}</p>
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppCheckin() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [pageState,   setPageState]   = useState<PageState>('checking')
  const [patientId,   setPatientId]   = useState<string | null>(null)
  const [nutriName,   setNutriName]   = useState<string | null>(null)
  const [existingLog, setExistingLog] = useState<Record<string, any> | null>(null)
  const [details,     setDetails]     = useState<Record<CheckKey, boolean>>(EMPTY)
  const [mood,        setMood]        = useState<number | null>(null)
  const [note,        setNote]        = useState('')
  const [showNote,    setShowNote]    = useState(false)
  const [saving,      setSaving]      = useState(false)
  const [saveError,   setSaveError]   = useState<string | null>(null)

  // Post-success
  const [streak,    setStreak]    = useState(0)
  const [adherence, setAdherence] = useState(0)
  const [weekDays,  setWeekDays]  = useState<WeekDay[]>([])

  // ── Init ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function init() {
      if (!user) return

      const { data: pat } = await supabase
        .from('patients')
        .select('id, nutritionist_id')
        .eq('profile_id', user.id)
        .maybeSingle()

      const pid = pat?.id ?? null
      setPatientId(pid)

      if (pat?.nutritionist_id) {
        const { data: np } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', pat.nutritionist_id)
          .maybeSingle()
        setNutriName((np as any)?.full_name ?? null)
      }

      if (!pid) { setPageState('form'); return }

      const { data: log } = await supabase
        .from('daily_logs')
        .select('*')
        .eq('patient_id', pid)
        .eq('date', getYesterday())
        .maybeSingle()

      if (log) {
        setExistingLog(log)
        setPageState('already_done')
      } else {
        setPageState('form')
      }
    }
    init()
  }, [user])

  // ── Actions ───────────────────────────────────────────────────────────────

  function toggleItem(key: CheckKey) {
    setDetails(prev => ({ ...prev, [key]: !prev[key] }))
  }

  async function submit() {
    if (!patientId || saving) return
    setSaving(true)
    setSaveError(null)

    const adh = calcAdherence(details)
    const { error } = await supabase.from('daily_logs').insert({
      patient_id: patientId,
      date: getYesterday(),
      adherence: adh,
      mood,
      note: note.trim() || null,
      details,
    })

    if (error) {
      setSaveError(error.message)
      setSaving(false)
      return
    }

    // Load last 90 days for streak + this week for the weekly grid (in parallel)
    const weekDates = getCurrentWeekDates()
    const [recentRes, weekRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('date, adherence')
        .eq('patient_id', patientId)
        .order('date', { ascending: false })
        .limit(90),
      supabase
        .from('daily_logs')
        .select('date')
        .eq('patient_id', patientId)
        .in('date', weekDates.map(d => d.date)),
    ])

    const doneSet = new Set((weekRes.data ?? []).map((l: any) => l.date))
    setStreak(calcStreak(recentRes.data ?? []))
    setAdherence(adh)
    setWeekDays(weekDates.map(d => ({ ...d, done: doneSet.has(d.date) })))
    setSaving(false)
    setPageState('success')
  }

  // ─────────────────────────────────────────────────────────────────────────

  const nutriFirst = nutriName ? nutriName.split(' ')[0] : null

  // ── Loading ───────────────────────────────────────────────────────────────

  if (pageState === 'checking') {
    return (
      <div className="ck-page">
        <CkHero subtitle="Cargando..." onBack={() => navigate('/app')} />
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <div className="loading-spinner" />
        </div>
      </div>
    )
  }

  // ── Already done ──────────────────────────────────────────────────────────

  if (pageState === 'already_done' && existingLog) {
    const adh = (existingLog.adherence as number) ?? 0
    const det = (existingLog.details ?? {}) as Record<string, boolean>

    return (
      <div className="ck-page">
        <CkHero
          subtitle="Ya registraste ayer · vuelve mañana"
          onBack={() => navigate('/app')}
        />
        <div className="ck-done-body">
          <div className="ck-done-icon">✅</div>
          <h2 className="ck-done-title">Ya registraste ayer</h2>
          <p className="ck-done-date">{fmtDate(existingLog.date)}</p>

          <div className="ck-summary">
            {CHECK_ITEMS.map(item => {
              const val = !!det[item.key]
              return (
                <div key={item.key} className={`ck-sum-item${val ? ' done' : ' miss'}`}>
                  <span className="ck-sum-emoji">{item.icon}</span>
                  <span className="ck-sum-label">{item.label}</span>
                  <span className="ck-sum-check">{val ? '✓' : '✗'}</span>
                </div>
              )
            })}
          </div>

          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <span className={`ck-adh-badge ${adhClass(adh)}`}>{adh}% de adherencia</span>
          </div>

          {existingLog.note && (
            <p style={{ fontSize: 13, color: 'var(--mut)', fontStyle: 'italic', textAlign: 'center', marginBottom: 16 }}>
              "{existingLog.note}"
            </p>
          )}

          <button className="ck-cta-btn" onClick={() => navigate('/app')}>← Volver al inicio</button>
        </div>
      </div>
    )
  }

  // ── Success ───────────────────────────────────────────────────────────────

  if (pageState === 'success') {
    return (
      <div className="ck-page">
        <CkHero
          subtitle={
            nutriFirst
              ? `Marca lo que cumpliste · ${nutriFirst} lo verá`
              : 'Marca lo que cumpliste · tu nutricionista lo verá'
          }
          onBack={() => navigate('/app')}
        />
        <div className="ck-success-body">

          {/* Circular progress */}
          <div className="ck-circle-wrap">
            <CircleProgress pct={adherence} />
          </div>

          {/* Streak pill */}
          {streak > 0 && (
            <div className="ck-streak-pill">
              🔥 <strong>{streak}</strong> {streak === 1 ? 'día seguido' : 'días seguidos'}
            </div>
          )}

          {/* Motivational text */}
          <h2 className="ck-success-title">{motivTitle(adherence)}</h2>
          <p className="ck-success-sub">
            Registro guardado.{nutriFirst
              ? ` ${nutriFirst} ya puede verlo en tu seguimiento.`
              : ' Tu nutricionista ya puede verlo en tu seguimiento.'}
          </p>

          {/* Weekly grid */}
          {weekDays.length > 0 && (
            <>
              <p className="ck-week-label">TU SEMANA</p>
              <div className="ck-week-row">
                {weekDays.map(day => (
                  <div key={day.date} className={`ck-day-box${day.done ? ' done' : ''}`}>
                    {day.done && <span className="ck-day-check" aria-hidden>✓</span>}
                    <span className="ck-day-lbl">{day.label}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* CTA */}
          <button className="ck-cta-btn" style={{ marginTop: 'auto' }} onClick={() => navigate('/app')}>
            Empezar el día 👊
          </button>

        </div>
      </div>
    )
  }

  // ── Form ──────────────────────────────────────────────────────────────────

  return (
    <div className="ck-page">
      <CkHero
        subtitle={
          nutriFirst
            ? `Marca lo que cumpliste · ${nutriFirst} lo verá`
            : 'Marca lo que cumpliste · tu nutricionista lo verá'
        }
        onBack={() => navigate('/app')}
      />

      <div className="ck-body">

        {/* Info card */}
        <div className="ck-info-card">
          <span className="ck-info-icon">🌱</span>
          <span className="ck-info-text">
            Empieza el día sabiendo cómo fue ayer. Te motiva
            {nutriFirst ? ` y le da a ${nutriFirst}` : ' y le da a tu nutricionista'} el registro para ajustar tu plan.
          </span>
        </div>

        {/* 8 check items */}
        {CHECK_ITEMS.map(item => {
          const done = details[item.key]
          return (
            <button
              key={item.key}
              className={`ck-item${done ? ' on' : ''}`}
              onClick={() => toggleItem(item.key)}
            >
              <span className="ck-item-emoji">{item.icon}</span>
              <span className="ck-item-label">{item.label}</span>
              <span className={`ck-check${done ? ' on' : ''}`}>
                {done && <span aria-hidden>✓</span>}
              </span>
            </button>
          )
        })}

        {/* Mood */}
        <p className="ck-section-title">¿Cómo te sentiste?</p>
        <div className="ck-mood-row">
          {MOODS.map(m => (
            <button
              key={m.value}
              className={`ck-mood-btn${mood === m.value ? ' on' : ''}`}
              onClick={() => setMood(mood === m.value ? null : m.value)}
              aria-label={`Estado de ánimo ${m.value}`}
            >
              {m.emoji}
            </button>
          ))}
        </div>

        {/* Note (colapsable) */}
        {!showNote ? (
          <button className="ck-add-note" onClick={() => setShowNote(true)}>
            + Añadir nota para tu nutricionista
          </button>
        ) : (
          <textarea
            className="ck-note"
            rows={3}
            placeholder="Cuéntale cómo te fue..."
            value={note}
            onChange={e => setNote(e.target.value)}
            maxLength={500}
            autoFocus
          />
        )}

        {saveError && (
          <p style={{ color: 'var(--ckk)', fontSize: 13 }}>{saveError}</p>
        )}

        {/* CTA */}
        <button className="ck-cta-btn" onClick={submit} disabled={saving}>
          {saving ? '⏳ Guardando...' : 'Guardar mi día'}
        </button>

      </div>
    </div>
  )
}
