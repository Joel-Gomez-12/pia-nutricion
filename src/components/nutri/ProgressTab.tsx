import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { DailyLog } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface WeightPoint {
  weekNum: number
  label: string
  weight: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MOOD_EMOJI = ['', '😔', '😐', '🙂', '😄']

const DETAIL_ITEMS = [
  { key: 'comidas',     label: 'Comidas',     icon: '🍽' },
  { key: 'ejercicio',   label: 'Ejercicio',   icon: '🏃' },
  { key: 'tratamiento', label: 'Tratamiento', icon: '💊' },
  { key: 'agua',        label: 'Agua',        icon: '💧' },
]

function calcStreak(logs: DailyLog[]): number {
  if (!logs.length) return 0
  const logDates = new Set(logs.map(l => l.date))
  const cur = new Date()
  let streak = 0
  for (let i = 0; i < 90; i++) {
    const ds = cur.toISOString().split('T')[0]
    if (logDates.has(ds)) { streak++; cur.setDate(cur.getDate() - 1) }
    else break
  }
  return streak
}

function avgAdherence(logs: DailyLog[]): number {
  const valid = logs.filter(l => l.adherence != null)
  if (!valid.length) return 0
  return Math.round(valid.reduce((s, l) => s + (l.adherence ?? 0), 0) / valid.length)
}

function adhClass(pct: number): string {
  return pct >= 75 ? 'hi' : pct >= 50 ? 'mid' : 'lo'
}

function fmtLogDate(ds: string): string {
  const today = new Date().toISOString().split('T')[0]
  const yest  = new Date(Date.now() - 86_400_000).toISOString().split('T')[0]
  if (ds === today) return 'Hoy'
  if (ds === yest)  return 'Ayer'
  return new Date(ds + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function weekNumFromStart(date: string, startDate: string): number {
  const ms = new Date(date).getTime() - new Date(startDate).getTime()
  return Math.max(1, Math.floor(ms / (7 * 86_400_000)) + 1)
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  patientId: string
  currentWeight: number | null
  createdAt: string
}

export function ProgressTab({ patientId, currentWeight, createdAt }: Props) {
  const [logs,        setLogs]        = useState<DailyLog[]>([])
  const [weightData,  setWeightData]  = useState<WeightPoint[]>([])
  const [loading,     setLoading]     = useState(true)
  const [period,      setPeriod]      = useState<30 | 90>(30)

  async function load() {
    setLoading(true)
    const fromDate = new Date()
    fromDate.setDate(fromDate.getDate() - period)
    const fromStr = fromDate.toISOString().split('T')[0]

    const [logsRes, weightRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('*')
        .eq('patient_id', patientId)
        .gte('date', fromStr)
        .order('date', { ascending: false }),
      supabase
        .from('progress_logs')
        .select('date, weight_kg')
        .eq('patient_id', patientId)
        .not('weight_kg', 'is', null)
        .order('date', { ascending: true }),
    ])

    setLogs(logsRes.data ?? [])

    // Group weight logs by week number from patient start date
    const wLogs = (weightRes.data ?? []) as { date: string; weight_kg: number }[]
    const byWeek = new Map<number, number>()
    for (const w of wLogs) {
      const wk = weekNumFromStart(w.date, createdAt)
      byWeek.set(wk, w.weight_kg)
    }
    const points: WeightPoint[] = Array.from(byWeek.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(-8) // last 8 weeks max
      .map(([wk, weight]) => ({ weekNum: wk, label: `S${wk}`, weight }))
    setWeightData(points)

    setLoading(false)
  }

  useEffect(() => { load() }, [patientId, period])

  const avg    = avgAdherence(logs)
  const streak = calcStreak(logs)
  const count  = logs.length

  // Peso perdido: from first to latest weight log
  const firstW = weightData[0]?.weight ?? null
  const lastW  = weightData[weightData.length - 1]?.weight ?? currentWeight
  const weightChange = firstW && lastW ? Math.round((lastW - firstW) * 10) / 10 : null

  // Weight bar chart
  const maxW = weightData.length ? Math.max(...weightData.map(w => w.weight)) : 0
  const minW = weightData.length ? Math.min(...weightData.map(w => w.weight)) : 0
  const wRange = maxW - minW || 1

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="loading-spinner" />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* 4-stat grid */}
      <div className="pf-prog-grid">
        <div className="pf-prog-cell green">
          <div className="pf-prog-val">{logs.length > 0 ? `${avg}%` : '—'}</div>
          <span className="pf-prog-lbl">Adherencia</span>
        </div>
        <div className="pf-prog-cell amber">
          <div className="pf-prog-val">
            {streak > 0 ? `${streak} 🔥` : '—'}
          </div>
          <span className="pf-prog-lbl">Días seguidos</span>
        </div>
        <div className="pf-prog-cell">
          <div className="pf-prog-val">{count}</div>
          <span className="pf-prog-lbl">Rutinas hechas</span>
        </div>
        <div className="pf-prog-cell">
          <div className="pf-prog-val" style={{
            color: weightChange === null ? 'var(--mut)'
              : weightChange <= 0 ? 'var(--tl)'
              : 'var(--ckk)',
            fontSize: 22,
          }}>
            {weightChange !== null
              ? `${weightChange > 0 ? '+' : ''}${weightChange} kg`
              : currentWeight ? `${currentWeight} kg` : '—'}
          </div>
          <span className="pf-prog-lbl">
            {weightChange !== null ? 'Peso perdido' : 'Peso actual'}
          </span>
        </div>
      </div>

      {/* Weight chart */}
      {weightData.length > 0 && (
        <div className="pf-weight-section">
          <div className="pf-weight-hdr">
            Peso · {weightData.length} semanas
          </div>
          <div className="pf-weight-bars">
            {weightData.map(w => {
              const heightPct = 20 + ((w.weight - minW) / wRange) * 60
              return (
                <div key={w.weekNum} className="pf-weight-col">
                  <div
                    className="pf-weight-bar"
                    style={{ height: `${heightPct}px` }}
                    title={`${w.weight} kg`}
                  />
                  <span className="pf-weight-wlbl">{w.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Period selector */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="pf-checkin-sub" style={{ fontWeight: 700, color: 'var(--sft)', textTransform: 'uppercase', fontSize: 11, letterSpacing: '0.08em' }}>
          Diario de check-in
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          {([30, 90] as const).map(p => (
            <button key={p}
              className={`prog-period-tab${period === p ? ' on' : ''}`}
              onClick={() => setPeriod(p)}>
              {p}d
            </button>
          ))}
        </div>
      </div>

      {/* Empty */}
      {logs.length === 0 && (
        <div className="nutri-empty">
          <div style={{ fontSize: 36, marginBottom: 8 }}>📊</div>
          <p style={{ fontFamily: 'Playfair Display, serif', color: 'var(--sft)' }}>
            Sin check-ins todavía
          </p>
          <p style={{ fontSize: 13, marginTop: 4 }}>
            El paciente registrará su adherencia diaria desde su app.
          </p>
        </div>
      )}

      {/* Day cards */}
      {logs.map(log => {
        const adh     = log.adherence ?? 0
        const cls     = log.adherence != null ? adhClass(adh) : 'mid'
        const isAlert = log.adherence != null && adh < 70
        const details = (log.details ?? {}) as Record<string, boolean | undefined>

        return (
          <div key={log.id} className={`pf-day-card${isAlert ? ' alert' : ''}`}>
            {/* Header: date + adherence % + mood */}
            <div className="pf-day-hdr">
              <span className="pf-day-date">{fmtLogDate(log.date)}</span>
              {log.adherence != null && (
                <span className={`pf-day-adh ${cls}`}>{adh}%</span>
              )}
              {log.mood != null && log.mood >= 1 && log.mood <= 4 && (
                <span className="pf-day-mood">{MOOD_EMOJI[log.mood]}</span>
              )}
            </div>

            {/* Progress bar */}
            {log.adherence != null && (
              <div className="pf-day-bar-track">
                <div
                  className={`pf-day-bar-fill ${cls}`}
                  style={{ width: `${adh}%` }}
                />
              </div>
            )}

            {/* Detail chips */}
            {log.details != null && (
              <div className="pf-day-chips">
                {DETAIL_ITEMS.map(({ key, label, icon }) => {
                  const val = details[key]
                  return (
                    <div
                      key={key}
                      className={`pf-day-chip${val === true ? ' done' : val === false ? ' miss' : ''}`}
                    >
                      <span className="pf-day-chip-icon">{icon}</span>
                      {label}
                    </div>
                  )
                })}
              </div>
            )}

            {/* Patient note */}
            {log.note && (
              <div className="pf-day-note">
                💬 {log.note}
              </div>
            )}
          </div>
        )
      })}

    </div>
  )
}
