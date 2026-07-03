import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { ModalNuevoPaciente } from '../../components/nutri/ModalNuevoPaciente'

// ─── Types ────────────────────────────────────────────────────────────────────

interface PatientSummary {
  id: string
  name: string
  createdAt: string
  weekNum: number
  adh7d: number | null
  lastLogDate: string | null
  lastLogCreatedAt: string | null
  hasActivePlan: boolean
  yesterdayLog: { adherence: number; details: Record<string, boolean> } | null
}

interface NutriStats {
  patientCount: number
  newThisWeek: number
  adh7d: number | null
  adhChange: number | null
  unreadCount: number
  unreadNames: string[]
  noPlanCount: number
  noPlanNames: string[]
  alertCount: number
}

interface AlertItem {
  type: 'low_adherence' | 'no_plan'
  patientId: string
  patientName: string
  adh?: number
  daysSinceLast?: number
  lastLogDate?: string | null
  isNew?: boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const AVATAR_COLORS = ['#4A8B3B', '#2D6A4F', '#B8922E', '#C0633A', '#3C6E9E', '#7A5BA8']
function avatarColor(name: string): string {
  const sum = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return AVATAR_COLORS[sum % AVATAR_COLORS.length]
}

function initials(name: string): string {
  return name.trim().split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
}

function weeksSince(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime()
  return Math.max(1, Math.floor(diff / (7 * 86_400_000)) + 1)
}

function fmtLastLog(date: string | null, createdAt: string | null): string {
  if (!date) return 'Sin actividad'
  const today = new Date().toISOString().split('T')[0]
  const yest = new Date(); yest.setDate(yest.getDate() - 1)
  const yestStr = yest.toISOString().split('T')[0]
  const diff = Math.floor((Date.now() - new Date(date + 'T12:00:00').getTime()) / 86_400_000)
  if (date === today) {
    const t = createdAt ? new Date(createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''
    return `Hoy${t ? ` ${t}` : ''}`
  }
  if (date === yestStr) {
    const t = createdAt ? new Date(createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''
    return `Ayer${t ? ` ${t}` : ''}`
  }
  if (diff < 7)  return `Hace ${diff} días`
  return `Hace ${Math.floor(diff / 7)} sem.`
}

function dayName(dateStr: string | null | undefined): string {
  if (!dateStr) return 'desconocida'
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long' })
}

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'BUENOS DÍAS'
  if (h < 20) return 'BUENAS TARDES'
  return 'BUENAS NOCHES'
}

function getDayLabel(): string {
  return new Date().toLocaleDateString('es-ES', { weekday: 'long' }).toUpperCase()
}

// Priority items for activity description — real data from daily_logs.details
const ITEM_DESC: Record<string, string> = {
  tratamiento: 'tratamiento seguido',
  comida: 'comida registrada',
  desayuno: 'desayuno registrado',
  cena: 'cena registrada',
  ejercicio: 'ejercicio completado',
  agua: 'agua completada',
  media: 'media mañana ok',
  merienda: 'merienda registrada',
}
const ITEM_PRIORITY = ['tratamiento', 'comida', 'desayuno', 'cena', 'ejercicio', 'agua', 'media', 'merienda']

function activityDesc(log: PatientSummary['yesterdayLog']): string {
  if (!log) return 'sin actividad'
  if (log.adherence === 100) return 'día completo'
  for (const key of ITEM_PRIORITY) {
    if (log.details[key]) return ITEM_DESC[key] ?? key
  }
  return `${log.adherence}% completado`
}

function activityStatus(log: PatientSummary['yesterdayLog']): 'done' | 'partial' | 'none' {
  if (!log || log.adherence === 0) return 'none'
  if (log.adherence >= 75) return 'done'
  return 'partial'
}

function adhBadgeClass(pct: number | null): string {
  if (pct === null) return 'none'
  if (pct >= 75) return 'hi'
  if (pct >= 50) return 'mid'
  return 'lo'
}

// ─── Component ────────────────────────────────────────────────────────────────

const MAX_PATIENTS_SHOWN = 4

export function NutriHome() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()

  const [loading,    setLoading]    = useState(true)
  const [stats,      setStats]      = useState<NutriStats | null>(null)
  const [patients,   setPatients]   = useState<PatientSummary[]>([])
  const [alerts,     setAlerts]     = useState<AlertItem[]>([])
  const [showAll,    setShowAll]    = useState(false)
  const [showModal,  setShowModal]  = useState(false)

  // ── Data fetch ────────────────────────────────────────────────────────────

  useEffect(() => { loadData() }, [user])

  async function loadData() {
    if (!user) return
    setLoading(true)

    const now = Date.now()
    const d7Str  = new Date(now - 7  * 86_400_000).toISOString().split('T')[0]
    const d14Str = new Date(now - 14 * 86_400_000).toISOString().split('T')[0]
    const yestStr = new Date(now - 86_400_000).toISOString().split('T')[0]

    // 1. Patients list for this nutritionist
    const { data: pats } = await supabase
      .from('patients')
      .select(`id, created_at, profile_id, profiles:profiles!patients_profile_id_fkey(full_name)`)
      .eq('nutritionist_id', user.id)
      .order('created_at', { ascending: false })

    if (!pats?.length) {
      setPatients([])
      setStats({ patientCount: 0, newThisWeek: 0, adh7d: null, adhChange: null, unreadCount: 0, unreadNames: [], noPlanCount: 0, noPlanNames: [], alertCount: 0 })
      setLoading(false)
      return
    }

    const patIds = pats.map((p: any) => p.id)

    // 2–4. Parallel queries
    const [logsRes, msgsRes, plansRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('patient_id, date, adherence, details, created_at')
        .in('patient_id', patIds)
        .gte('date', d14Str)
        .order('date', { ascending: false }),
      supabase
        .from('messages')
        .select('id, patient_id, sender_role, read_at')
        .in('patient_id', patIds)
        .eq('sender_role', 'patient')
        .is('read_at', null),
      supabase
        .from('plans')
        .select('patient_id, active')
        .in('patient_id', patIds)
        .eq('active', true),
    ])

    const logs  = logsRes.data  ?? []
    const msgs  = msgsRes.data  ?? []
    const plans = plansRes.data ?? []

    // ── Build per-patient summaries ────────────────────────────────────────

    const patientsWithStats: PatientSummary[] = pats.map((p: any) => {
      const patLogs = logs.filter((l: any) => l.patient_id === p.id)
      const last7   = patLogs.filter((l: any) => l.date >= d7Str)
      const prev7   = patLogs.filter((l: any) => l.date >= d14Str && l.date < d7Str)
      const lastLog = patLogs[0] ?? null

      const adh7d = last7.length
        ? Math.round(last7.reduce((s: number, l: any) => s + (l.adherence ?? 0), 0) / last7.length)
        : null

      const yesterdayRaw = patLogs.find((l: any) => l.date === yestStr) ?? null

      return {
        id:               p.id,
        name:             (p.profiles as any)?.full_name ?? 'Sin nombre',
        createdAt:        p.created_at,
        weekNum:          weeksSince(p.created_at),
        adh7d,
        lastLogDate:      lastLog?.date ?? null,
        lastLogCreatedAt: lastLog?.created_at ?? null,
        hasActivePlan:    plans.some((pl: any) => pl.patient_id === p.id),
        yesterdayLog:     yesterdayRaw
          ? { adherence: yesterdayRaw.adherence ?? 0, details: (yesterdayRaw.details ?? {}) as Record<string, boolean> }
          : null,
      }
    })

    // ── Global stats ───────────────────────────────────────────────────────

    const all7  = logs.filter((l: any) => l.date >= d7Str)
    const all14 = logs.filter((l: any) => l.date >= d14Str && l.date < d7Str)
    const adh7d  = all7.length  ? Math.round(all7.reduce( (s: number, l: any) => s + (l.adherence ?? 0), 0) / all7.length)  : null
    const adhPrv = all14.length ? Math.round(all14.reduce((s: number, l: any) => s + (l.adherence ?? 0), 0) / all14.length) : null

    const newThisWeek = pats.filter((p: any) => new Date(p.created_at).getTime() >= now - 7 * 86_400_000).length

    // Unread: count distinct patients with unread messages
    const unreadPids = [...new Set(msgs.map((m: any) => m.patient_id))]
    const unreadNames = patientsWithStats
      .filter(p => unreadPids.includes(p.id))
      .map(p => p.name.split(' ')[0])

    // No plan
    const noPlans = patientsWithStats.filter(p => !p.hasActivePlan)

    // ── Alerts ─────────────────────────────────────────────────────────────

    const alertList: AlertItem[] = []

    // Low adherence (< 60% in last 7 days)
    for (const p of patientsWithStats) {
      if (p.adh7d !== null && p.adh7d < 60) {
        const daysSinceLast = p.lastLogDate
          ? Math.floor((now - new Date(p.lastLogDate + 'T12:00:00').getTime()) / 86_400_000)
          : 99
        alertList.push({ type: 'low_adherence', patientId: p.id, patientName: p.name, adh: p.adh7d, daysSinceLast, lastLogDate: p.lastLogDate })
      }
    }

    // No plan assigned
    for (const p of noPlans) {
      const isNew = weeksSince(p.createdAt) <= 1
      alertList.push({ type: 'no_plan', patientId: p.id, patientName: p.name, isNew })
    }

    setStats({
      patientCount: pats.length,
      newThisWeek,
      adh7d,
      adhChange: adh7d !== null && adhPrv !== null ? adh7d - adhPrv : null,
      unreadCount: unreadPids.length,
      unreadNames,
      noPlanCount: noPlans.length,
      noPlanNames: noPlans.map(p => p.name.split(' ')[0]),
      alertCount: alertList.length,
    })
    setPatients(patientsWithStats)
    setAlerts(alertList)
    setLoading(false)
  }

  // ── Sign out ──────────────────────────────────────────────────────────────

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="nh-page">
        <div className="nh-hero">
          <p className="nh-hero-greeting">{getDayLabel()} · {getGreeting()}</p>
          <h1 className="nh-hero-name">Hola, {profile?.full_name?.split(' ')[0] ?? '…'}</h1>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <div className="loading-spinner" />
        </div>
      </div>
    )
  }

  // ── Empty state ───────────────────────────────────────────────────────────

  if (!stats || stats.patientCount === 0) {
    return (
      <div className="nh-page">
        <div className="nh-hero">
          <p className="nh-hero-greeting">{getDayLabel()} · {getGreeting()}</p>
          <h1 className="nh-hero-name">Hola, {profile?.full_name?.split(' ')[0] ?? ''}</h1>
          <p className="nh-hero-sub">Aún no tienes pacientes activos</p>
        </div>
        <div className="nh-body" style={{ alignItems: 'center', paddingTop: '2rem' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>👥</div>
          <p style={{ fontFamily: 'Playfair Display, serif', fontSize: '1.1rem', color: 'var(--sft)', marginBottom: 8, textAlign: 'center' }}>
            Añade tu primer paciente
          </p>
          <button className="btn-primary" style={{ width: 'auto', padding: '12px 24px' }}
            onClick={() => setShowModal(true)}>
            + Nuevo paciente
          </button>
        </div>
        {showModal && <ModalNuevoPaciente onClose={() => setShowModal(false)} onCreated={loadData} />}
      </div>
    )
  }

  // ── Visible patients ──────────────────────────────────────────────────────

  const visiblePatients = showAll ? patients : patients.slice(0, MAX_PATIENTS_SHOWN)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="nh-page">

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <div className="nh-hero">
        <div className="nh-hero-top">
          <div>
            <p className="nh-hero-greeting">{getDayLabel()} · {getGreeting()}</p>
            <h1 className="nh-hero-name">Hola, {profile?.full_name?.split(' ')[0] ?? ''}</h1>
            <p className="nh-hero-sub">
              {stats.patientCount} {stats.patientCount === 1 ? 'paciente activa' : 'pacientes activas'}
              {stats.alertCount > 0 && ` · ${stats.alertCount} ${stats.alertCount === 1 ? 'alerta' : 'alertas'}`}
            </p>
          </div>
          <div className="nh-hero-avatar" title={profile?.full_name ?? ''}>
            {initials(profile?.full_name ?? '?')}
          </div>
        </div>
      </div>

      <div className="nh-body">

        {/* ── Stats 2×2 ────────────────────────────────────────────────── */}
        <div className="nh-stats-grid">

          {/* Pacientes */}
          <div className="nh-card">
            <span className="nh-card-icon">👥</span>
            <div className="nh-card-val">{stats.patientCount}</div>
            <div className="nh-card-label">PACIENTES</div>
            {stats.newThisWeek > 0 && (
              <div className="nh-card-sub trend-up">↑ {stats.newThisWeek} esta semana</div>
            )}
          </div>

          {/* Adherencia */}
          <div className="nh-card">
            <span className="nh-card-icon">📊</span>
            <div className="nh-card-val">
              {stats.adh7d !== null ? `${stats.adh7d}%` : '—'}
            </div>
            <div className="nh-card-label">ADHERENCIA</div>
            {stats.adhChange !== null && (
              <div className={`nh-card-sub ${stats.adhChange >= 0 ? 'trend-up' : 'trend-dn'}`}>
                {stats.adhChange >= 0 ? '↑' : '↓'} {Math.abs(stats.adhChange)}% vs. anterior
              </div>
            )}
          </div>

          {/* Sin leer */}
          <div className="nh-card">
            <span className="nh-card-icon">💬</span>
            <div className="nh-card-val">{stats.unreadCount}</div>
            <div className="nh-card-label">SIN LEER</div>
            {stats.unreadNames.length > 0 && (
              <div className="nh-card-sub names">{stats.unreadNames.slice(0, 3).join(', ')}</div>
            )}
          </div>

          {/* Sin plan — FASE 2: will show appointments when calendar table is added */}
          <div className="nh-card">
            <span className="nh-card-icon">📋</span>
            <div className="nh-card-val">{stats.noPlanCount}</div>
            <div className="nh-card-label">SIN PLAN</div>
            {stats.noPlanNames.length > 0 && (
              <div className="nh-card-sub names">{stats.noPlanNames.slice(0, 2).join(', ')}</div>
            )}
          </div>

        </div>

        {/* ── Alertas ──────────────────────────────────────────────────── */}
        {alerts.length > 0 && (
          <>
            <p className="nh-section-title">ALERTAS</p>
            <div className="nh-alerts">
              {alerts.map((a, i) => (
                <button
                  key={`${a.type}-${a.patientId}`}
                  className={`nh-alert-row ${a.type === 'low_adherence' ? 'warn' : 'info'}`}
                  onClick={() => navigate(`/nutri/paciente/${a.patientId}`)}
                >
                  <span className="nh-alert-badge">
                    {a.type === 'low_adherence' ? '⚠️' : (a.isNew ? 'NEW' : '📋')}
                  </span>
                  <div className="nh-alert-body">
                    <div className="nh-alert-title">
                      {a.patientName}
                      {a.type === 'low_adherence' && a.adh !== undefined && ` · ${a.adh}% adherencia`}
                      {a.type === 'no_plan' && ' · Sin plan asignado'}
                    </div>
                    <div className="nh-alert-sub">
                      {a.type === 'low_adherence'
                        ? `${a.daysSinceLast === 99 ? 'Sin actividad registrada' : `${a.daysSinceLast} días sin actividad`} · última conexión: ${dayName(a.lastLogDate)}`
                        : `Paciente ${a.isNew ? 'nueva' : ''}. Pendiente asignar dieta y objetivos.`
                      }
                    </div>
                  </div>
                  <span className="nh-alert-arrow">›</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* ── Pacientes ────────────────────────────────────────────────── */}
        <div className="nh-section-header">
          <p className="nh-section-title" style={{ margin: 0 }}>PACIENTES</p>
          {patients.length > MAX_PATIENTS_SHOWN && (
            <button className="nh-ver-todas" onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Ver menos' : 'Ver todas'}
            </button>
          )}
        </div>

        <div className="nh-patient-list">
          {visiblePatients.map(p => {
            const adhCls = adhBadgeClass(p.adh7d)
            return (
              <button
                key={p.id}
                className="nh-patient-row"
                onClick={() => navigate(`/nutri/paciente/${p.id}`)}
              >
                <div className="nh-avatar" style={{ background: avatarColor(p.name) }}>
                  {initials(p.name)}
                </div>
                <div className="nh-patient-info">
                  <div className="nh-patient-name">{p.name}</div>
                  <div className="nh-patient-meta">
                    Sem. {p.weekNum} · {fmtLastLog(p.lastLogDate, p.lastLogCreatedAt)}
                  </div>
                </div>
                {p.adh7d !== null ? (
                  <span className={`nh-adh-badge ${adhCls}`}>{p.adh7d}%</span>
                ) : (
                  <span className="nh-adh-badge none">—</span>
                )}
              </button>
            )
          })}
        </div>

        {/* ── Accesos rápidos ──────────────────────────────────────────── */}
        <p className="nh-section-title">ACCESOS RÁPIDOS</p>
        <div className="nh-quick-grid">
          <button className="nh-quick-btn" onClick={() => setShowModal(true)}>
            <span className="nh-quick-icon">➕</span>
            <span className="nh-quick-label">Nuevo paciente</span>
          </button>
          <button className="nh-quick-btn" onClick={() => navigate('/nutri/biblioteca')}>
            <span className="nh-quick-icon">📚</span>
            <span className="nh-quick-label">Mi recetario</span>
          </button>
          <button className="nh-quick-btn" onClick={() => navigate('/nutri/chat')}>
            <span className="nh-quick-icon">💬</span>
            <span className="nh-quick-label">Chat pendiente</span>
          </button>
          {/* FASE 2: reports / informes */}
          <button className="nh-quick-btn" disabled style={{ opacity: .45 }}>
            <span className="nh-quick-icon">📈</span>
            <span className="nh-quick-label">Informes</span>
          </button>
        </div>

        {/* ── Actividad de hoy ─────────────────────────────────────────── */}
        {patients.some(p => p.yesterdayLog !== null || true) && (
          <>
            <p className="nh-section-title">ACTIVIDAD DE HOY</p>
            <div className="nh-activity-list">
              {patients.slice(0, 6).map(p => {
                const status = activityStatus(p.yesterdayLog)
                const desc   = activityDesc(p.yesterdayLog)
                return (
                  <button
                    key={p.id}
                    className="nh-activity-row"
                    onClick={() => navigate(`/nutri/paciente/${p.id}`)}
                  >
                    <div className="nh-avatar sm" style={{ background: avatarColor(p.name) }}>
                      {initials(p.name)}
                    </div>
                    <div className="nh-act-text">
                      <span className="nh-act-name">{p.name.split(' ')[0]}</span>
                      <span className="nh-act-desc"> · {desc}</span>
                    </div>
                    <span className={`nh-act-status ${status}`}>
                      {status === 'done' ? '✓' : status === 'partial' ? '→' : '!'}
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {/* ── Cuenta ───────────────────────────────────────────────────── */}
        <div className="nh-account-row">
          <div className="nh-account-info">
            <div className="nh-account-name">{profile?.full_name ?? ''}</div>
            <div className="nh-account-email">{profile?.email ?? ''}</div>
          </div>
          <button className="nh-signout-btn" onClick={handleSignOut}>
            Cerrar sesión
          </button>
        </div>

      </div>

      {showModal && <ModalNuevoPaciente onClose={() => setShowModal(false)} onCreated={loadData} />}
    </div>
  )
}
