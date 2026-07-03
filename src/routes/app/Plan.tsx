import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { Meal, Exercise, Treatment, Patient } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

type Section = 'diet' | 'exercise' | 'treatment'
type SelectedDay = 'today' | 1 | 2 | 3 | 4 | 5 | 6 | 7

// ─── Constants ────────────────────────────────────────────────────────────────

const SLOT_ORDER = ['Desayuno', 'Media mañana', 'Almuerzo', 'Merienda', 'Cena', 'Colación']
const SCHEDULE_ORDER = ['Mañana', 'Mediodía', 'Tarde', 'Noche']
const SCHEDULE_ICON: Record<string, string> = {
  'Mañana': '☀️', 'Mediodía': '🌤', 'Tarde': '🌙', 'Noche': '🌃',
}

const DAY_BTNS: { key: SelectedDay; label: string }[] = [
  { key: 'today', label: 'Hoy' },
  { key: 1, label: 'L' },
  { key: 2, label: 'M' },
  { key: 3, label: 'X' },
  { key: 4, label: 'J' },
  { key: 5, label: 'V' },
  { key: 6, label: 'S' },
  { key: 7, label: 'D' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

// JS getDay() returns 0=Sun..6=Sat; DB stores 1=Mon..7=Dom
function jsToDBDay(jsDay: number): number {
  return jsDay === 0 ? 7 : jsDay
}

function resolveDay(sel: SelectedDay): number {
  if (sel === 'today') return jsToDBDay(new Date().getDay())
  return sel
}

function mealPassesDay(meal: Meal, dbDay: number): boolean {
  return meal.day_of_week === null || meal.day_of_week === 0 || meal.day_of_week === dbDay
}

// meal.tags = what restrictions this meal accommodates; [] = safe for all
function mealPassesIntol(meal: Meal, intolerances: string[]): boolean {
  if (intolerances.length === 0) return true
  if (meal.tags.length === 0) return true
  return intolerances.every(intol => meal.tags.includes(intol))
}

function groupBySlot(meals: Meal[]): { slot: string; meals: Meal[] }[] {
  const map: Record<string, Meal[]> = {}
  for (const m of meals) {
    const s = m.slot ?? 'Otros'
    if (!map[s]) map[s] = []
    map[s].push(m)
  }
  const ordered = SLOT_ORDER.filter(s => map[s]?.length).map(s => ({ slot: s, meals: map[s] }))
  const others  = Object.keys(map).filter(s => !SLOT_ORDER.includes(s)).map(s => ({ slot: s, meals: map[s] }))
  return [...ordered, ...others]
}

function groupBySchedule(txs: Treatment[]): { group: string; items: Treatment[] }[] {
  const map: Record<string, Treatment[]> = {}
  for (const t of txs) {
    const g = t.schedule_group ?? 'Sin horario'
    if (!map[g]) map[g] = []
    map[g].push(t)
  }
  const ordered = SCHEDULE_ORDER.filter(g => map[g]?.length).map(g => ({ group: g, items: map[g] }))
  const others  = Object.keys(map).filter(g => !SCHEDULE_ORDER.includes(g)).map(g => ({ group: g, items: map[g] }))
  return [...ordered, ...others]
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppPlan() {
  const { user } = useAuth()

  const [section,     setSection]     = useState<Section>('diet')
  const [selectedDay, setSelectedDay] = useState<SelectedDay>('today')
  const [patient,     setPatient]     = useState<Patient | null>(null)
  const [meals,       setMeals]       = useState<Meal[]>([])
  const [exercises,   setExercises]   = useState<Exercise[]>([])
  const [treatments,  setTreatments]  = useState<Treatment[]>([])
  const [loading,     setLoading]     = useState(true)

  // ── Load ──────────────────────────────────────────────────────────────────

  async function load() {
    if (!user) return
    setLoading(true)

    const { data: pat } = await supabase
      .from('patients')
      .select('*')
      .eq('profile_id', user.id)
      .single()

    if (!pat) { setLoading(false); return }
    setPatient(pat as Patient)

    const { data: plans } = await supabase
      .from('plans')
      .select('id, type')
      .eq('patient_id', pat.id)
      .eq('active', true)

    if (!plans?.length) { setLoading(false); return }

    const dietPlanId = (plans as any[]).find(p => p.type === 'diet')?.id
    const exPlanId   = (plans as any[]).find(p => p.type === 'exercise')?.id
    const txPlanId   = (plans as any[]).find(p => p.type === 'treatment')?.id

    const [mealsRes, exRes, txRes] = await Promise.all([
      dietPlanId
        ? supabase.from('meals').select('*').eq('plan_id', dietPlanId).order('sort')
        : Promise.resolve({ data: [] }),
      exPlanId
        ? supabase.from('exercises').select('*').eq('plan_id', exPlanId).order('sort')
        : Promise.resolve({ data: [] }),
      txPlanId
        ? supabase.from('treatments').select('*').eq('plan_id', txPlanId).order('sort')
        : Promise.resolve({ data: [] }),
    ])

    setMeals((mealsRes.data ?? []) as Meal[])
    setExercises((exRes.data ?? []) as Exercise[])
    setTreatments((txRes.data ?? []) as Treatment[])
    setLoading(false)
  }

  useEffect(() => { load() }, [user])

  // ── Derived data ──────────────────────────────────────────────────────────

  const intolerances  = patient?.intolerances ?? []
  const dbDay         = resolveDay(selectedDay)
  const filteredMeals = meals.filter(m => mealPassesDay(m, dbDay) && mealPassesIntol(m, intolerances))
  const slotGroups    = groupBySlot(filteredMeals)
  const txGroups      = groupBySchedule(treatments)

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem 0' }}>
        <div className="loading-spinner" />
      </div>
    )
  }

  return (
    <div className="app-plan-page">

      {/* ── Header ── */}
      <div className="app-plan-hdr">
        <h1 className="app-plan-title">Mi Plan</h1>
        {patient?.goal && <p className="app-plan-sub">{patient.goal}</p>}
      </div>

      {/* ── Sub-tabs ── */}
      <div className="app-plan-stabs">
        {([
          { key: 'diet',      label: '🥗 Dieta' },
          { key: 'exercise',  label: '🏃 Ejercicio' },
          { key: 'treatment', label: '💊 Tratamiento' },
        ] as { key: Section; label: string }[]).map(s => (
          <button
            key={s.key}
            className={`app-plan-stab${section === s.key ? ' on' : ''}`}
            onClick={() => setSection(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* ═══════════════ DIETA ═══════════════ */}
      {section === 'diet' && (
        <>
          {/* Day selector */}
          <div className="app-plan-day-bar">
            {DAY_BTNS.map(d => (
              <button
                key={String(d.key)}
                className={`app-plan-day-btn${selectedDay === d.key ? ' on' : ''}`}
                onClick={() => setSelectedDay(d.key)}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Intolerance notice */}
          {intolerances.length > 0 && (
            <div className="app-plan-intol-notice">
              <span>🛡</span>
              <span>Filtrado según tus restricciones: <strong>{intolerances.join(', ')}</strong></span>
            </div>
          )}

          {/* Meal groups */}
          {slotGroups.length === 0 ? (
            <div className="app-plan-empty">
              <div className="app-plan-empty-icon">🥗</div>
              <p className="app-plan-empty-text">Sin comidas para este día</p>
              <p className="app-plan-empty-sub">
                {meals.length > 0
                  ? 'Prueba seleccionando otro día o comprueba tus restricciones.'
                  : 'Tu nutricionista todavía no ha configurado tu plan de dieta.'}
              </p>
            </div>
          ) : (
            slotGroups.map(({ slot, meals: slotMeals }) => (
              <div key={slot} className="app-plan-slot-group">
                <div className="app-plan-slot-label">{slot}</div>
                {slotMeals.map(m => (
                  <div key={m.id} className="app-plan-meal-card">
                    <div className="app-plan-meal-name">{m.name}</div>
                    <div className="app-plan-meal-meta">
                      {m.time && (
                        <span className="app-plan-meal-time">🕐 {m.time.slice(0, 5)}</span>
                      )}
                      {m.kcal != null && (
                        <span className="app-plan-meal-pill">{m.kcal} kcal</span>
                      )}
                      {m.protein_g != null && (
                        <span className="app-plan-meal-pill">{m.protein_g}g prot.</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </>
      )}

      {/* ═══════════════ EJERCICIO ═══════════════ */}
      {section === 'exercise' && (
        <div className="app-plan-section-body">
          {exercises.length === 0 ? (
            <div className="app-plan-empty">
              <div className="app-plan-empty-icon">🏃</div>
              <p className="app-plan-empty-text">Sin ejercicios asignados</p>
              <p className="app-plan-empty-sub">Tu nutricionista añadirá una rutina de actividad suave cuando esté lista.</p>
            </div>
          ) : (
            exercises.map(ex => (
              <div key={ex.id} className="app-plan-ex-card">
                <div className="app-plan-ex-name">{ex.name}</div>
                {ex.detail && <div className="app-plan-ex-detail">{ex.detail}</div>}
                <span className="app-plan-ex-badge">Actividad suave</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* ═══════════════ TRATAMIENTO ═══════════════ */}
      {section === 'treatment' && (
        <>
          {txGroups.length === 0 ? (
            <div className="app-plan-empty">
              <div className="app-plan-empty-icon">💊</div>
              <p className="app-plan-empty-text">Sin tratamiento asignado</p>
              <p className="app-plan-empty-sub">Tu nutricionista todavía no ha añadido pautas de suplementación o tratamiento.</p>
            </div>
          ) : (
            txGroups.map(({ group, items }) => (
              <div key={group} className="app-plan-tx-group">
                <div className="app-plan-tx-group-label">
                  <span>{SCHEDULE_ICON[group] ?? '⏰'}</span>
                  {group}
                </div>
                {items.map(tx => (
                  <div key={tx.id} className="app-plan-tx-card">
                    <div className="app-plan-tx-info">
                      <div className="app-plan-tx-name">{tx.name}</div>
                      {tx.dose && <div className="app-plan-tx-dose">{tx.dose}</div>}
                    </div>
                    {tx.time && (
                      <div className="app-plan-tx-time">🕐 {tx.time.slice(0, 5)}</div>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </>
      )}

    </div>
  )
}
