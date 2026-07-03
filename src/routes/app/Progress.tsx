import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'
import type { ProgressLog, DailyLog } from '../../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isoWeekMonday(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  const dow = d.getDay() === 0 ? 6 : d.getDay() - 1  // 0=Mon..6=Sun
  const mon = new Date(d)
  mon.setDate(d.getDate() - dow)
  return mon.toISOString().split('T')[0]
}

function weekLabel(mondayStr: string): string {
  return new Date(mondayStr + 'T12:00:00')
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function getWeeklyAdherence(
  logs: Pick<DailyLog, 'date' | 'adherence'>[],
): { label: string; avg: number }[] {
  const map = new Map<string, number[]>()
  for (const log of logs) {
    const mon = isoWeekMonday(log.date)
    if (!map.has(mon)) map.set(mon, [])
    map.get(mon)!.push(log.adherence ?? 0)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([mon, vals]) => ({
      label: weekLabel(mon),
      avg: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length),
    }))
}

// ─── SVG weight chart ─────────────────────────────────────────────────────────

function WeightChart({ logs }: { logs: ProgressLog[] }) {
  if (logs.length < 2) {
    return (
      <div className="pprog-empty">
        {logs.length === 0
          ? 'Registra tu peso en el check-in matutino para ver la gráfica.'
          : 'Registra al menos 2 pesadas para ver la evolución.'}
      </div>
    )
  }

  const W = 340, H = 160
  const P = { t: 14, r: 14, b: 32, l: 42 }
  const IW = W - P.l - P.r
  const IH = H - P.t - P.b
  const n = logs.length

  const vals = logs.map(l => l.weight_kg as number)
  const rawMin = Math.min(...vals)
  const rawMax = Math.max(...vals)
  const span   = rawMax - rawMin || 1
  const minV   = rawMin - span * 0.12
  const maxV   = rawMax + span * 0.12

  const xS = (i: number) => P.l + (i / (n - 1)) * IW
  const yS = (v: number) => P.t + IH - ((v - minV) / (maxV - minV)) * IH

  const pts = logs.map((l, i) =>
    `${xS(i).toFixed(1)},${yS(l.weight_kg as number).toFixed(1)}`
  ).join(' L ')

  const linePath = `M ${pts}`
  const areaPath = `${linePath} L ${xS(n - 1).toFixed(1)},${(P.t + IH).toFixed(1)} L ${P.l.toFixed(1)},${(P.t + IH).toFixed(1)} Z`

  const yTicks = [rawMin, (rawMin + rawMax) / 2, rawMax]

  const xIdxs: number[] = n <= 5
    ? Array.from({ length: n }, (_, i) => i)
    : [0, 1, 2, 3, 4].map(k => Math.round(k * (n - 1) / 4))

  function fmtDate(ds: string) {
    return new Date(ds + 'T12:00:00')
      .toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wg37" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#4A8B3B" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#4A8B3B" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Y grid */}
      {yTicks.map((v, i) => (
        <g key={i}>
          <line
            x1={P.l} y1={yS(v)}
            x2={W - P.r} y2={yS(v)}
            stroke="#D4C8B8" strokeWidth={1} strokeDasharray="3,4"
          />
          <text
            x={P.l - 5} y={yS(v) + 4}
            textAnchor="end" fontSize={9} fill="#857870"
          >
            {v.toFixed(1)}
          </text>
        </g>
      ))}

      {/* Area fill */}
      <path d={areaPath} fill="url(#wg37)" />

      {/* Line */}
      <path
        d={linePath} fill="none"
        stroke="#4A8B3B" strokeWidth={2.5}
        strokeLinecap="round" strokeLinejoin="round"
      />

      {/* Data points */}
      {logs.map((l, i) => (
        <circle
          key={i}
          cx={xS(i)} cy={yS(l.weight_kg as number)}
          r={4} fill="#4A8B3B" stroke="#fff" strokeWidth={2}
        />
      ))}

      {/* X labels */}
      {xIdxs.map(i => (
        <text
          key={i}
          x={xS(i)} y={H - P.b + 14}
          textAnchor="middle" fontSize={9} fill="#857870"
        >
          {fmtDate(logs[i].date)}
        </text>
      ))}
    </svg>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppProgress() {
  const { user } = useAuth()
  const { t } = useLang()
  const navigate = useNavigate()

  const [loading,    setLoading]    = useState(true)
  const [weightLogs, setWeightLogs] = useState<ProgressLog[]>([])
  const [weeklyAdh,  setWeeklyAdh]  = useState<{ label: string; avg: number }[]>([])

  useEffect(() => {
    async function load() {
      if (!user) return

      const { data: pat } = await supabase
        .from('patients')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (!pat) { setLoading(false); return }

      // Last 8 weeks cutoff
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - 56)
      const cutoffStr = cutoff.toISOString().split('T')[0]

      const [{ data: wl }, { data: dl }] = await Promise.all([
        supabase
          .from('progress_logs')
          .select('*')
          .eq('patient_id', pat.id)
          .not('weight_kg', 'is', null)
          .order('date', { ascending: true }),
        supabase
          .from('daily_logs')
          .select('date, adherence')
          .eq('patient_id', pat.id)
          .gte('date', cutoffStr)
          .order('date', { ascending: true }),
      ])

      setWeightLogs((wl ?? []) as ProgressLog[])
      setWeeklyAdh(
        getWeeklyAdherence((dl ?? []) as Pick<DailyLog, 'date' | 'adherence'>[])
      )
      setLoading(false)
    }
    load()
  }, [user])

  // ── Derived stats ─────────────────────────────────────────────────────────

  const lastW   = weightLogs.length > 0 ? weightLogs[weightLogs.length - 1].weight_kg : null
  const firstW  = weightLogs.length > 0 ? weightLogs[0].weight_kg : null
  const deltaW  = (lastW != null && firstW != null) ? lastW - firstW : null

  const avgAdh  = weeklyAdh.length > 0
    ? Math.round(weeklyAdh.reduce((s, w) => s + w.avg, 0) / weeklyAdh.length)
    : null

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="pprog-page">

      {/* Topbar */}
      <div className="pprog-topbar">
        <button className="pprog-back" onClick={() => navigate('/app/perfil')}>
          {t('progress.back')}
        </button>
        <span className="pprog-topbar-title">{t('progress.title')}</span>
        <span style={{ minWidth: 60 }} />
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <div className="loading-spinner" />
        </div>
      ) : (
        <div className="pprog-body">

          {/* ── Peso ── */}
          <div className="pprog-card">
            <p className="pprog-card-title">{t('progress.weight')}</p>

            {weightLogs.length >= 2 && (
              <div className="pprog-stats">
                {lastW != null && (
                  <div className="pprog-stat">
                    <div className="pprog-stat-val">{lastW.toFixed(1)} kg</div>
                    <div className="pprog-stat-lbl">Actual</div>
                  </div>
                )}
                {deltaW != null && (
                  <div className="pprog-stat">
                    <div
                      className="pprog-stat-val"
                      style={{ color: deltaW <= 0 ? '#4A8B3B' : '#C0633A' }}
                    >
                      {deltaW > 0 ? '+' : ''}{deltaW.toFixed(1)} kg
                    </div>
                    <div className="pprog-stat-lbl">Variación</div>
                  </div>
                )}
                <div className="pprog-stat">
                  <div className="pprog-stat-val">{weightLogs.length}</div>
                  <div className="pprog-stat-lbl">Registros</div>
                </div>
              </div>
            )}

            <WeightChart logs={weightLogs} />
          </div>

          {/* ── Adherencia semanal ── */}
          <div className="pprog-card">
            <p className="pprog-card-title">{t('progress.adherence')}</p>

            {weeklyAdh.length === 0 ? (
              <div className="pprog-empty">{t('progress.adherence.empty')}</div>
            ) : (
              <>
                {avgAdh != null && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                    <span
                      className={`checkin-adh-badge ${avgAdh >= 75 ? 'hi' : avgAdh >= 50 ? 'mid' : 'lo'}`}
                    >
                      {avgAdh}% {t('progress.adherence')}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--mut)' }}>
                      {weeklyAdh.length} semanas
                    </span>
                  </div>
                )}

                <div className="pprog-weeks">
                  {weeklyAdh.map((w, i) => (
                    <div key={i} className="pprog-week-col">
                      <div className="pprog-bar-wrap">
                        <div
                          className={`pprog-bar ${w.avg >= 75 ? 'hi' : w.avg >= 50 ? 'mid' : 'lo'}`}
                          style={{ height: `${Math.max(w.avg, 5)}%` }}
                        />
                      </div>
                      <div className="pprog-week-lbl">{w.label}</div>
                      <div className="pprog-week-pct">{w.avg}%</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

        </div>
      )}
    </div>
  )
}
