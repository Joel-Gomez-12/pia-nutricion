import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { ModalNuevoPaciente } from '../../components/nutri/ModalNuevoPaciente'
import type { Clinic, Profile } from '../../types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface PatientRow {
  id: string
  name: string
  goal: string | null
  createdAt: string
  weekNum: number
  adh7d: number | null
  lastLogDate: string | null
  lastLogCreatedAt: string | null
  hasActivePlan: boolean
  isNew: boolean
  isAlert: boolean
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
  return Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / (7 * 86_400_000)) + 1)
}
function fmtLastLog(date: string | null, createdAt: string | null): string {
  if (!date) return 'Sin actividad'
  const now = Date.now()
  const today = new Date().toISOString().split('T')[0]
  const yest = new Date(now - 86_400_000).toISOString().split('T')[0]
  const diff = Math.floor((now - new Date(date + 'T12:00:00').getTime()) / 86_400_000)
  const timePart = createdAt
    ? new Date(createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : ''
  if (date === today) return `Hoy${timePart ? ` ${timePart}` : ''}`
  if (date === yest)  return `Ayer${timePart ? ` ${timePart}` : ''}`
  if (diff < 7)  return `Hace ${diff} días`
  return `Hace ${Math.floor(diff / 7)} sem.`
}
function adhBadgeClass(pct: number | null): string {
  if (pct === null) return 'none'
  return pct >= 75 ? 'hi' : pct >= 50 ? 'mid' : 'lo'
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NutriPacientes() {
  const { clinic } = useOutletContext<{ clinic: Clinic | null; profile: Profile | null }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading,   setLoading]   = useState(true)
  const [patients,  setPatients]  = useState<PatientRow[]>([])
  const [search,    setSearch]    = useState('')
  const [tab,       setTab]       = useState<'all' | 'alerts'>('all')
  const [showModal, setShowModal] = useState(false)

  // ── Data ──────────────────────────────────────────────────────────────────

  useEffect(() => { loadData() }, [user])

  async function loadData() {
    if (!user) return
    setLoading(true)

    const now = Date.now()
    const d7Str  = new Date(now - 7  * 86_400_000).toISOString().split('T')[0]
    const d14Str = new Date(now - 14 * 86_400_000).toISOString().split('T')[0]

    // Patients list
    const { data: pats } = await supabase
      .from('patients')
      .select(`id, created_at, goal, profiles:profiles!patients_profile_id_fkey(full_name)`)
      .eq('nutritionist_id', user.id)
      .order('created_at', { ascending: false })

    if (!pats?.length) { setPatients([]); setLoading(false); return }

    const patIds = pats.map((p: any) => p.id)

    const [logsRes, plansRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('patient_id, date, adherence, created_at')
        .in('patient_id', patIds)
        .gte('date', d14Str)
        .order('date', { ascending: false }),
      supabase
        .from('plans')
        .select('patient_id')
        .in('patient_id', patIds)
        .eq('active', true),
    ])

    const logs  = logsRes.data  ?? []
    const plans = plansRes.data ?? []

    const rows: PatientRow[] = pats.map((p: any) => {
      const patLogs = logs.filter((l: any) => l.patient_id === p.id)
      const last7   = patLogs.filter((l: any) => l.date >= d7Str)
      const lastLog = patLogs[0] ?? null
      const adh7d   = last7.length
        ? Math.round(last7.reduce((s: number, l: any) => s + (l.adherence ?? 0), 0) / last7.length)
        : null
      const wk          = weeksSince(p.created_at)
      const hasActivePlan = plans.some((pl: any) => pl.patient_id === p.id)
      const isNew         = wk <= 1

      return {
        id:               p.id,
        name:             (p.profiles as any)?.full_name ?? 'Sin nombre',
        goal:             p.goal ?? null,
        createdAt:        p.created_at,
        weekNum:          wk,
        adh7d,
        lastLogDate:      lastLog?.date ?? null,
        lastLogCreatedAt: lastLog?.created_at ?? null,
        hasActivePlan,
        isNew,
        isAlert: (!isNew && adh7d !== null && adh7d < 60) || !hasActivePlan,
      }
    })

    setPatients(rows)
    setLoading(false)
  }

  // ── Filter ────────────────────────────────────────────────────────────────

  const alertCount = patients.filter(p => p.isAlert).length

  const filtered = patients
    .filter(p => tab === 'all' || p.isAlert)
    .filter(p =>
      !search.trim() ||
      p.name.toLowerCase().includes(search.trim().toLowerCase())
    )

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="np-page">

      {/* Hero */}
      <div className="np-hero">
        <div>
          <p className="np-hero-clinic">{clinic?.name ?? 'Mi clínica'}</p>
          <h1 className="np-hero-title">Pacientes</h1>
        </div>
        <button
          className="np-add-btn"
          onClick={() => setShowModal(true)}
          aria-label="Nuevo paciente"
        >
          +
        </button>
      </div>

      <div className="np-body">

        {/* Search */}
        <div className="np-search-wrap">
          <span className="np-search-icon">🔍</span>
          <input
            className="np-search"
            type="text"
            placeholder="Buscar paciente..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoComplete="off"
          />
          {search && (
            <button className="np-search-clear" onClick={() => setSearch('')} aria-label="Limpiar">✕</button>
          )}
        </div>

        {/* Tabs */}
        <div className="np-tabs">
          <button
            className={`np-tab${tab === 'all' ? ' on' : ''}`}
            onClick={() => setTab('all')}
          >
            Todas ({patients.length})
          </button>
          <button
            className={`np-tab${tab === 'alerts' ? ' on' : ''}`}
            onClick={() => setTab('alerts')}
          >
            {alertCount > 0 ? '⚠️ ' : ''}Alertas ({alertCount})
          </button>
        </div>

        {/* List */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="np-empty">
            {search
              ? `Sin resultados para "${search}"`
              : patients.length === 0
                ? 'Aún no tienes pacientes. Usa el botón + para añadir el primero.'
                : 'No hay pacientes con alertas activas 🎉'
            }
          </div>
        ) : (
          <div className="np-list">
            {filtered.map(p => (
              <button
                key={p.id}
                className="np-patient-row"
                onClick={() => navigate(`/nutri/paciente/${p.id}`)}
              >
                <div className="np-avatar" style={{ background: avatarColor(p.name) }}>
                  {initials(p.name)}
                </div>
                <div className="np-info">
                  <div className="np-name">{p.name}</div>
                  <div className="np-meta">
                    Sem. {p.weekNum}
                    {p.goal ? ` · ${p.goal}` : ''}
                    {' · '}{fmtLastLog(p.lastLogDate, p.lastLogCreatedAt)}
                  </div>
                </div>
                {p.isNew ? (
                  <span className="np-badge new">Nueva</span>
                ) : p.adh7d !== null ? (
                  <span className={`np-badge ${adhBadgeClass(p.adh7d)}`}>{p.adh7d}%</span>
                ) : (
                  <span className="np-badge none">—</span>
                )}
              </button>
            ))}
          </div>
        )}

      </div>

      {showModal && (
        <ModalNuevoPaciente onClose={() => setShowModal(false)} onCreated={loadData} />
      )}
    </div>
  )
}
