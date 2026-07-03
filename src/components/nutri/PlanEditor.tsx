import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

type PlanSection = 'diet' | 'exercise' | 'treatment'

// ─── Local row types ──────────────────────────────────────────────────────────

interface MealRow {
  _key: string
  id?: string
  day_of_week: number
  slot: string
  name: string
  time: string
  kcal: string
  protein_g: string
  tags: string[]
  sort: number
  editing: boolean
}

interface ExRow {
  _key: string
  id?: string
  name: string
  detail: string
  sort: number
  editing: boolean
}

interface TxRow {
  _key: string
  id?: string
  name: string
  dose: string
  schedule_group: string
  time: string
  sort: number
  editing: boolean
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SLOTS      = ['Desayuno', 'Media mañana', 'Almuerzo', 'Merienda', 'Cena', 'Colación']
const DAYS       = ['Todos los días', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const DAYS_SHORT = ['Todos', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const SCHEDULES  = ['Mañana', 'Mediodía', 'Tarde', 'Noche']
const MEAL_TAGS  = [
  'Sin gluten', 'Sin lactosa', 'Sin huevo',
  'Sin marisco', 'Sin soja', 'Sin frutos secos',
  'Vegetariano', 'Vegano',
]

const INTOL_LABELS: Record<string, string> = {
  nolactose: 'sin lactosa',
  nogluten: 'sin gluten',
  nonuts: 'sin frutos secos',
  noegg: 'sin huevo',
  noseafood: 'sin marisco',
  nosoy: 'sin soja',
  vegetarian: 'vegetariano',
  vegan: 'vegano',
}

let _nextKey = 0
function nextKey() { return `k${++_nextKey}` }

// ─── Week helper ──────────────────────────────────────────────────────────────

function getWeekDates(): Date[] {
  const now = new Date()
  const dow = now.getDay() // 0=Sun
  const mon = new Date(now)
  mon.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon)
    d.setDate(mon.getDate() + i)
    return d
  })
}

// JS getDay() → DB day_of_week: 1=Mon … 7=Sun
function jsDayToDb(js: number): number {
  return js === 0 ? 7 : js
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  patientId: string
  patientKcal: number | null
  intolerances?: string[]
}

export function PlanEditor({ patientId, patientKcal, intolerances = [] }: Props) {
  const [section,   setSection]   = useState<PlanSection>('diet')
  const [loading,   setLoading]   = useState(true)
  const [saved,     setSaved]     = useState<PlanSection | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Week day picker (1=Mon … 7=Sun)
  const weekDates = getWeekDates()
  const [selectedDow, setSelectedDow] = useState<number>(jsDayToDb(new Date().getDay()))

  // Diet state
  const [dietPlanId, setDietPlanId] = useState<string | null>(null)
  const [meals,      setMeals]      = useState<MealRow[]>([])
  const [dietSaving, setDietSaving] = useState(false)

  // Exercise state
  const [exPlanId,   setExPlanId]   = useState<string | null>(null)
  const [exercises,  setExercises]  = useState<ExRow[]>([])
  const [exSaving,   setExSaving]   = useState(false)

  // Treatment state
  const [txPlanId,    setTxPlanId]    = useState<string | null>(null)
  const [treatments,  setTreatments]  = useState<TxRow[]>([])
  const [txSaving,    setTxSaving]    = useState(false)

  // ── Load ────────────────────────────────────────────────────────────────────

  async function load() {
    setLoading(true)
    setSaveError(null)

    const { data: plans } = await supabase
      .from('plans')
      .select('id, type')
      .eq('patient_id', patientId)
      .eq('active', true)

    const dietP = plans?.find(p => p.type === 'diet')
    const exP   = plans?.find(p => p.type === 'exercise')
    const txP   = plans?.find(p => p.type === 'treatment')

    setDietPlanId(dietP?.id ?? null)
    setExPlanId(exP?.id ?? null)
    setTxPlanId(txP?.id ?? null)

    if (dietP) {
      const { data } = await supabase
        .from('meals').select('*').eq('plan_id', dietP.id).order('sort')
      setMeals((data ?? []).map(m => ({
        _key: nextKey(), id: m.id,
        day_of_week: m.day_of_week ?? 0,
        slot: m.slot ?? 'Desayuno',
        name: m.name ?? '',
        time: m.time ?? '',
        kcal: m.kcal?.toString() ?? '',
        protein_g: m.protein_g?.toString() ?? '',
        tags: m.tags ?? [],
        sort: m.sort ?? 0,
        editing: false,
      })))
    }

    if (exP) {
      const { data } = await supabase
        .from('exercises').select('*').eq('plan_id', exP.id).order('sort')
      setExercises((data ?? []).map(e => ({
        _key: nextKey(), id: e.id,
        name: e.name ?? '', detail: e.detail ?? '',
        sort: e.sort ?? 0, editing: false,
      })))
    }

    if (txP) {
      const { data } = await supabase
        .from('treatments').select('*').eq('plan_id', txP.id).order('sort')
      setTreatments((data ?? []).map(t => ({
        _key: nextKey(), id: t.id,
        name: t.name ?? '', dose: t.dose ?? '',
        schedule_group: t.schedule_group ?? 'Mañana',
        time: t.time ?? '', sort: t.sort ?? 0, editing: false,
      })))
    }

    setLoading(false)
  }

  useEffect(() => { load() }, [patientId])

  // ── Ensure plan exists ──────────────────────────────────────────────────────

  async function ensurePlan(type: PlanSection): Promise<string> {
    const existing =
      type === 'diet'      ? dietPlanId :
      type === 'exercise'  ? exPlanId   : txPlanId
    if (existing) return existing
    const { data, error } = await supabase
      .from('plans').insert({ patient_id: patientId, type, active: true })
      .select('id').single()
    if (error || !data) throw new Error(error?.message ?? 'No se pudo crear el plan')
    const pid = data.id as string
    if (type === 'diet')         setDietPlanId(pid)
    else if (type === 'exercise') setExPlanId(pid)
    else                          setTxPlanId(pid)
    return pid
  }

  // ── Save diet ───────────────────────────────────────────────────────────────

  async function saveDiet() {
    const invalid = meals.find(m => !m.name.trim())
    if (invalid) { setSaveError('Hay comidas sin nombre. Completa o elimina antes de guardar.'); return }
    setSaveError(null); setDietSaving(true)
    try {
      const planId = await ensurePlan('diet')
      await supabase.from('meals').delete().eq('plan_id', planId)
      if (meals.length > 0) {
        const { error } = await supabase.from('meals').insert(
          meals.map((m, i) => ({
            plan_id: planId, day_of_week: m.day_of_week, slot: m.slot,
            name: m.name.trim(), time: m.time || null,
            kcal: m.kcal ? Number(m.kcal) : null,
            protein_g: m.protein_g ? Number(m.protein_g) : null,
            tags: m.tags, sort: i,
          }))
        )
        if (error) throw error
      }
      setSaved('diet'); setTimeout(() => setSaved(null), 2500)
    } catch (e: any) {
      setSaveError(e.message ?? 'Error al guardar')
    } finally { setDietSaving(false) }
  }

  // ── Save exercise ───────────────────────────────────────────────────────────

  async function saveExercise() {
    const invalid = exercises.find(e => !e.name.trim())
    if (invalid) { setSaveError('Hay ejercicios sin nombre.'); return }
    setSaveError(null); setExSaving(true)
    try {
      const planId = await ensurePlan('exercise')
      await supabase.from('exercises').delete().eq('plan_id', planId)
      if (exercises.length > 0) {
        const { error } = await supabase.from('exercises').insert(
          exercises.map((e, i) => ({
            plan_id: planId, name: e.name.trim(),
            detail: e.detail || null, intensity: 'suave', sort: i,
          }))
        )
        if (error) throw error
      }
      setSaved('exercise'); setTimeout(() => setSaved(null), 2500)
    } catch (e: any) {
      setSaveError(e.message ?? 'Error al guardar')
    } finally { setExSaving(false) }
  }

  // ── Save treatment ──────────────────────────────────────────────────────────

  async function saveTreatment() {
    const invalid = treatments.find(t => !t.name.trim())
    if (invalid) { setSaveError('Hay tratamientos sin nombre.'); return }
    setSaveError(null); setTxSaving(true)
    try {
      const planId = await ensurePlan('treatment')
      await supabase.from('treatments').delete().eq('plan_id', planId)
      if (treatments.length > 0) {
        const { error } = await supabase.from('treatments').insert(
          treatments.map((t, i) => ({
            plan_id: planId, name: t.name.trim(), dose: t.dose || null,
            schedule_group: t.schedule_group || null, time: t.time || null, sort: i,
          }))
        )
        if (error) throw error
      }
      setSaved('treatment'); setTimeout(() => setSaved(null), 2500)
    } catch (e: any) {
      setSaveError(e.message ?? 'Error al guardar')
    } finally { setTxSaving(false) }
  }

  // ── Meal helpers ────────────────────────────────────────────────────────────

  function addMeal() {
    setMeals(prev => [...prev, {
      _key: nextKey(), day_of_week: selectedDow, slot: 'Desayuno',
      name: '', time: '', kcal: '', protein_g: '', tags: [],
      sort: prev.length, editing: true,
    }])
  }
  function updateMeal(k: string, patch: Partial<MealRow>) {
    setMeals(prev => prev.map(m => m._key === k ? { ...m, ...patch } : m))
  }
  function removeMeal(k: string) {
    setMeals(prev => prev.filter(m => m._key !== k))
  }
  function toggleMealTag(k: string, tag: string) {
    setMeals(prev => prev.map(m => {
      if (m._key !== k) return m
      const tags = m.tags.includes(tag) ? m.tags.filter(t => t !== tag) : [...m.tags, tag]
      return { ...m, tags }
    }))
  }

  // ── Exercise helpers ────────────────────────────────────────────────────────

  function addExercise() {
    setExercises(prev => [...prev, {
      _key: nextKey(), name: '', detail: '', sort: prev.length, editing: true,
    }])
  }
  function updateEx(k: string, patch: Partial<ExRow>) {
    setExercises(prev => prev.map(e => e._key === k ? { ...e, ...patch } : e))
  }
  function removeEx(k: string) {
    setExercises(prev => prev.filter(e => e._key !== k))
  }

  // ── Treatment helpers ───────────────────────────────────────────────────────

  function addTreatment() {
    setTreatments(prev => [...prev, {
      _key: nextKey(), name: '', dose: '', schedule_group: 'Mañana', time: '', sort: prev.length, editing: true,
    }])
  }
  function updateTx(k: string, patch: Partial<TxRow>) {
    setTreatments(prev => prev.map(t => t._key === k ? { ...t, ...patch } : t))
  }
  function removeTx(k: string) {
    setTreatments(prev => prev.filter(t => t._key !== k))
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="loading-spinner" />
      </div>
    )
  }

  const todayDow    = jsDayToDb(new Date().getDay())
  const filteredMeals = meals.filter(m =>
    m.day_of_week === 0 || m.day_of_week === selectedDow
  )
  const totalKcal   = filteredMeals.reduce((s, m) => s + (Number(m.kcal) || 0), 0)
  const totalProt   = filteredMeals.reduce((s, m) => s + (Number(m.protein_g) || 0), 0)

  const intolText = intolerances
    .map(i => INTOL_LABELS[i] ?? i)
    .join(', ')

  return (
    <div>
      {/* Sub-section tabs */}
      <div className="plan-stabs">
        {(['diet', 'exercise', 'treatment'] as PlanSection[]).map(s => (
          <button
            key={s}
            className={`plan-stab${section === s ? ' on' : ''}`}
            onClick={() => { setSection(s); setSaveError(null) }}
          >
            {s === 'diet' ? '🥗 Dieta' : s === 'exercise' ? '🏃 Ejercicio' : '💊 Trat.'}
          </button>
        ))}
      </div>

      {saveError && (
        <div className="alert-error" style={{ marginBottom: 12 }}>{saveError}</div>
      )}

      {/* ── DIET ── */}
      {section === 'diet' && (
        <div>
          {saved === 'diet' && (
            <div className="alert-success" style={{ marginBottom: 12 }}>✅ Dieta guardada correctamente</div>
          )}

          {/* Week day picker */}
          <div className="pf-week-strip">
            {weekDates.map((d, i) => {
              const dow = i + 1 // 1=Mon … 7=Sun
              const isToday = dow === todayDow
              return (
                <button
                  key={dow}
                  type="button"
                  className={`pf-week-day${selectedDow === dow ? ' on' : ''}${isToday && selectedDow !== dow ? ' today' : ''}`}
                  onClick={() => setSelectedDow(dow)}
                >
                  {DAYS_SHORT[dow]}
                  <span className="pf-wd-num">{d.getDate()}</span>
                </button>
              )
            })}
          </div>

          {/* Intolerancias filter banner */}
          {intolerances.length > 0 && (
            <div className="pf-filter-banner">
              <span>🚫</span>
              <span>Filtrado: {intolText}</span>
            </div>
          )}

          {/* Kcal summary bar */}
          {patientKcal && patientKcal > 0 && totalKcal > 0 && (
            <div className={`plan-kcal-bar${totalKcal > patientKcal ? ' over' : ''}`}>
              <span>Plan: <strong>{totalKcal} kcal</strong></span>
              <span>Objetivo: {patientKcal} kcal</span>
              <span className="plan-kcal-diff">
                {totalKcal > patientKcal
                  ? `+${totalKcal - patientKcal} kcal sobre objetivo`
                  : `${patientKcal - totalKcal} kcal bajo objetivo`}
              </span>
            </div>
          )}

          {filteredMeals.length === 0 && meals.length === 0 && (
            <div className="plan-empty">
              <div style={{ fontSize: 32, marginBottom: 8 }}>🥗</div>
              <p>No hay comidas en el plan todavía.</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>Pulsa "+ Añadir toma" para empezar.</p>
            </div>
          )}
          {filteredMeals.length === 0 && meals.length > 0 && (
            <div className="plan-empty">
              <p style={{ fontSize: 13 }}>Sin comidas para {DAYS_SHORT[selectedDow]}.</p>
            </div>
          )}

          {/* Meal rows */}
          <div className="pf-meal-list">
            {filteredMeals.map(m => (
              <div key={m._key}>
                {m.editing ? (
                  <div className="plan-card">
                    <div className="plan-card-form">
                      <div className="plan-form-row">
                        <select className="form-input" style={{ flex: '0 0 130px' }}
                          value={m.slot} onChange={e => updateMeal(m._key, { slot: e.target.value })}>
                          {SLOTS.map(s => <option key={s}>{s}</option>)}
                        </select>
                        <select className="form-input" style={{ flex: 1 }}
                          value={m.day_of_week} onChange={e => updateMeal(m._key, { day_of_week: Number(e.target.value) })}>
                          {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                        </select>
                        <input className="form-input" type="time" style={{ flex: '0 0 100px' }}
                          value={m.time} onChange={e => updateMeal(m._key, { time: e.target.value })} />
                      </div>
                      <input className="form-input" type="text" placeholder="Nombre de la comida *"
                        value={m.name} onChange={e => updateMeal(m._key, { name: e.target.value })} autoFocus />
                      <div className="plan-form-row">
                        <div className="form-field" style={{ flex: 1, margin: 0 }}>
                          <label className="form-label">Kcal</label>
                          <input className="form-input" type="number" min={0} max={3000}
                            placeholder="450" value={m.kcal} onChange={e => updateMeal(m._key, { kcal: e.target.value })} />
                        </div>
                        <div className="form-field" style={{ flex: 1, margin: 0 }}>
                          <label className="form-label">Proteína (g)</label>
                          <input className="form-input" type="number" min={0} max={500}
                            placeholder="30" value={m.protein_g} onChange={e => updateMeal(m._key, { protein_g: e.target.value })} />
                        </div>
                      </div>
                      <div>
                        <label className="form-label">Etiquetas</label>
                        <div className="intol-picker" style={{ marginTop: 6 }}>
                          {MEAL_TAGS.map(tag => (
                            <button key={tag} type="button"
                              className={`intol-opt${m.tags.includes(tag) ? ' on' : ''}`}
                              style={{ fontSize: 11.5, padding: '4px 10px' }}
                              onClick={() => toggleMealTag(m._key, tag)}>
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="plan-form-actions">
                        <button className="btn-primary" type="button"
                          disabled={!m.name.trim()}
                          onClick={() => updateMeal(m._key, { editing: false })}
                          style={{ flex: 1, fontSize: 13, padding: '9px' }}>
                          Confirmar
                        </button>
                        <button className="btn-ghost" type="button"
                          onClick={() => m.id ? updateMeal(m._key, { editing: false }) : removeMeal(m._key)}
                          style={{ fontSize: 13, padding: '9px 14px' }}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pf-meal-row" onClick={() => updateMeal(m._key, { editing: true })}>
                    {m.time && <span className="pf-meal-time">{m.time}</span>}
                    <div className="pf-meal-info">
                      <div className="pf-meal-name">{m.name}</div>
                      {(m.kcal || m.protein_g) && (
                        <div className="pf-meal-meta">
                          {[m.kcal && `${m.kcal} kcal`, m.protein_g && `${m.protein_g}g prot`]
                            .filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <button className="pf-meal-edit" type="button"
                      onClick={e => { e.stopPropagation(); updateMeal(m._key, { editing: true }) }}
                      title="Editar">✎</button>
                    <button className="plan-remove-btn" type="button"
                      onClick={e => { e.stopPropagation(); removeMeal(m._key) }}
                      title="Eliminar">×</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add + Total footer */}
          <button className="pf-add-row" type="button" onClick={addMeal}>
            + Añadir toma <span>+</span>
          </button>

          {totalKcal > 0 && (
            <div className="pf-plan-total">
              Total: <strong>{totalKcal.toLocaleString('es-ES')} kcal</strong>
              {totalProt > 0 && ` · ${totalProt}g prot`}
            </div>
          )}

          <button
            className="btn-primary"
            type="button"
            disabled={dietSaving}
            onClick={saveDiet}
            style={{ marginTop: 8 }}
          >
            {dietSaving ? '⏳ Guardando...' : '💾 Guardar dieta'}
          </button>
        </div>
      )}

      {/* ── EXERCISE ── */}
      {section === 'exercise' && (
        <div>
          {saved === 'exercise' && (
            <div className="alert-success" style={{ marginBottom: 12 }}>✅ Ejercicio guardado</div>
          )}
          <div className="plan-note">
            Solo actividad suave y segura: pasear, pilates, movilidad. No se incluye ejercicio intenso.
          </div>
          {exercises.length === 0 && (
            <div className="plan-empty">
              <div style={{ fontSize: 32, marginBottom: 8 }}>🏃</div>
              <p>No hay ejercicios en el plan todavía.</p>
            </div>
          )}
          <div className="plan-card-list">
            {exercises.map(e => (
              <div key={e._key} className="plan-card">
                {e.editing ? (
                  <div className="plan-card-form">
                    <input className="form-input" type="text"
                      placeholder="Actividad * (ej. Paseo matutino)"
                      value={e.name} onChange={x => updateEx(e._key, { name: x.target.value })} autoFocus />
                    <textarea className="form-input" rows={2}
                      placeholder="Detalle (duración, repeticiones, intensidad suave…)"
                      value={e.detail} onChange={x => updateEx(e._key, { detail: x.target.value })}
                      style={{ resize: 'vertical' }} />
                    <div className="plan-form-actions">
                      <button className="btn-primary" type="button" disabled={!e.name.trim()}
                        onClick={() => updateEx(e._key, { editing: false })}
                        style={{ flex: 1, fontSize: 13, padding: '9px' }}>Confirmar</button>
                      <button className="btn-ghost" type="button"
                        onClick={() => e.id ? updateEx(e._key, { editing: false }) : removeEx(e._key)}
                        style={{ fontSize: 13, padding: '9px 14px' }}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="plan-card-view" onClick={() => updateEx(e._key, { editing: true })}>
                    <div style={{ flex: 1 }}>
                      <div className="plan-card-name">{e.name}</div>
                      {e.detail && <div className="plan-card-detail">{e.detail}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                      <span className="plan-intensity-tag">suave</span>
                      <button className="plan-remove-btn" type="button"
                        onClick={ev => { ev.stopPropagation(); removeEx(e._key) }}>×</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="plan-bottom-actions">
            <button className="btn-ghost" type="button" style={{ flex: 1 }} onClick={addExercise}>
              + Añadir ejercicio
            </button>
            <button className="btn-primary" type="button" style={{ flex: 1 }}
              disabled={exSaving} onClick={saveExercise}>
              {exSaving ? '⏳ Guardando...' : '💾 Guardar ejercicio'}
            </button>
          </div>
        </div>
      )}

      {/* ── TREATMENT ── */}
      {section === 'treatment' && (
        <div>
          {saved === 'treatment' && (
            <div className="alert-success" style={{ marginBottom: 12 }}>✅ Tratamiento guardado</div>
          )}
          {treatments.length === 0 && (
            <div className="plan-empty">
              <div style={{ fontSize: 32, marginBottom: 8 }}>💊</div>
              <p>No hay tratamientos en el plan todavía.</p>
            </div>
          )}
          <div className="plan-card-list">
            {treatments.map(t => (
              <div key={t._key} className="plan-card">
                {t.editing ? (
                  <div className="plan-card-form">
                    <input className="form-input" type="text"
                      placeholder="Nombre * (ej. Omega-3, Vitamina D)"
                      value={t.name} onChange={x => updateTx(t._key, { name: x.target.value })} autoFocus />
                    <input className="form-input" type="text" placeholder="Dosis (ej. 1 cápsula)"
                      value={t.dose} onChange={x => updateTx(t._key, { dose: x.target.value })} />
                    <div className="plan-form-row">
                      <select className="form-input" style={{ flex: 1 }}
                        value={t.schedule_group} onChange={x => updateTx(t._key, { schedule_group: x.target.value })}>
                        {SCHEDULES.map(s => <option key={s}>{s}</option>)}
                      </select>
                      <input className="form-input" type="time" style={{ flex: '0 0 110px' }}
                        value={t.time} onChange={x => updateTx(t._key, { time: x.target.value })} />
                    </div>
                    <div className="plan-form-actions">
                      <button className="btn-primary" type="button" disabled={!t.name.trim()}
                        onClick={() => updateTx(t._key, { editing: false })}
                        style={{ flex: 1, fontSize: 13, padding: '9px' }}>Confirmar</button>
                      <button className="btn-ghost" type="button"
                        onClick={() => t.id ? updateTx(t._key, { editing: false }) : removeTx(t._key)}
                        style={{ fontSize: 13, padding: '9px 14px' }}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="plan-card-view" onClick={() => updateTx(t._key, { editing: true })}>
                    <div style={{ flex: 1 }}>
                      <div className="plan-card-name">{t.name}</div>
                      <div className="plan-card-detail">
                        {[t.dose, t.schedule_group, t.time].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                      {t.schedule_group && (
                        <span className="plan-schedule-tag">{t.schedule_group}</span>
                      )}
                      <button className="plan-remove-btn" type="button"
                        onClick={ev => { ev.stopPropagation(); removeTx(t._key) }}>×</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="plan-bottom-actions">
            <button className="btn-ghost" type="button" style={{ flex: 1 }} onClick={addTreatment}>
              + Añadir tratamiento
            </button>
            <button className="btn-primary" type="button" style={{ flex: 1 }}
              disabled={txSaving} onClick={saveTreatment}>
              {txSaving ? '⏳ Guardando...' : '💾 Guardar tratamiento'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
