import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { Meal, Patient } from '../../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getGreeting(): { period: string; day: string } {
  const h = new Date().getHours()
  const period =
    h >= 6 && h < 12 ? 'BUENOS DÍAS' :
    h >= 12 && h < 20 ? 'BUENAS TARDES' : 'BUENAS NOCHES'
  const day = new Date()
    .toLocaleDateString('es-ES', { weekday: 'long' })
    .toUpperCase()
  return { period, day }
}

function jsToDBDay(jsDay: number): number {
  return jsDay === 0 ? 7 : jsDay
}

// ─── Ring component ───────────────────────────────────────────────────────────

interface RingProps {
  pct: number
  color?: string
  size?: number
  stroke?: number
}
function Ring({ pct, color = 'var(--tl)', size = 58, stroke = 5 }: RingProps) {
  const r = (size - stroke * 2) / 2
  const c = 2 * Math.PI * r
  const dash = Math.max(0, Math.min(pct, 1)) * c
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke="var(--crd)" strokeWidth={stroke}
      />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${c}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AppHome() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { period, day } = getGreeting()
  const firstName = profile?.full_name?.split(' ')[0] ?? 'tú'

  const [patient,        setPatient]        = useState<Patient | null>(null)
  const [adherenceToday, setAdherenceToday] = useState<number | null>(null)
  const [nextMeal,       setNextMeal]       = useState<Meal | null>(null)

  useEffect(() => {
    async function loadHomeData() {
      if (!user) return

      const { data: pat } = await supabase
        .from('patients')
        .select('*')
        .eq('profile_id', user.id)
        .single()

      if (!pat) return
      setPatient(pat as Patient)

      const today = new Date().toISOString().split('T')[0]

      const [logRes, planRes] = await Promise.all([
        supabase
          .from('daily_logs')
          .select('adherence')
          .eq('patient_id', pat.id)
          .eq('date', today)
          .maybeSingle(),
        supabase
          .from('plans')
          .select('id')
          .eq('patient_id', pat.id)
          .eq('type', 'diet')
          .eq('active', true)
          .maybeSingle(),
      ])

      if (logRes.data) setAdherenceToday(logRes.data.adherence)

      if (planRes.data) {
        const now     = new Date()
        const nowTime = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`
        const dbDay   = jsToDBDay(now.getDay())
        const intols  = (pat as Patient).intolerances ?? []

        const { data: meals } = await supabase
          .from('meals')
          .select('*')
          .eq('plan_id', planRes.data.id)
          .not('time', 'is', null)
          .order('time')

        if (meals?.length) {
          const todayMeals = (meals as Meal[]).filter(m => {
            const dayOk   = m.day_of_week === null || m.day_of_week === 0 || m.day_of_week === dbDay
            const intolOk = m.tags.length === 0 || intols.every(i => m.tags.includes(i))
            return dayOk && intolOk
          })
          const upcoming = todayMeals.find(m => m.time != null && m.time > nowTime)
          setNextMeal(upcoming ?? todayMeals[0] ?? null)
        }
      }
    }

    loadHomeData()
  }, [user])

  // ── Derived ───────────────────────────────────────────────────────────────

  const adhPct   = adherenceToday != null ? adherenceToday / 100 : 0
  const adhLabel = adherenceToday != null ? `${adherenceToday}%` : '—'
  const targetKcal = patient?.target_kcal ?? 1650

  const dietCardSub = nextMeal
    ? `${nextMeal.slot ?? nextMeal.name}${nextMeal.time ? ' · ' + nextMeal.time.slice(0, 5) : ''}`
    : 'Ver tu dieta'

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="home-page">
      {/* ── Header verde ── */}
      <header className="home-hdr">
        <div className="home-hdr-inner">
          <div>
            <p className="home-label">{day} · {period}</p>
            <h1 className="home-title">Hola, {firstName}</h1>
            <p className="home-sub">Vas por buen camino. Sigamos hoy.</p>
          </div>
          <button className="home-bell" aria-label="Notificaciones">🔔</button>
        </div>
      </header>

      <div className="home-body">
        {/* ── Check-in matutino ── */}
        <button className="checkin-card" onClick={() => navigate('/app/checkin')}>
          <span className="checkin-icon">☀️</span>
          <div className="checkin-text">
            <strong>Buenos días, {firstName}</strong>
            <p>¿Cómo fue ayer? Repásalo en 20 segundos</p>
          </div>
          <span className="card-arrow">›</span>
        </button>

        {/* ── Avisos ── */}
        <button className="avisos-card" onClick={() => navigate('/app/recordatorios')}>
          <span className="avisos-icon">🔔</span>
          <div className="avisos-text">
            <strong>Avisos activados</strong>
            <p>
              {nextMeal
                ? `Próximo: ${nextMeal.slot ?? 'Comida'}${nextMeal.time ? ' · ' + nextMeal.time.slice(0, 5) : ''}`
                : 'Próximo: sin comidas configuradas'}
            </p>
          </div>
          <span className="card-arrow" style={{ color: 'rgba(255,255,255,.5)' }}>›</span>
        </button>

        {/* ── Tu día de hoy ── */}
        <div className="section-row">
          <span className="section-label">TU DÍA DE HOY</span>
          <button className="section-link" onClick={() => navigate('/app/plan')}>Ver plan</button>
        </div>
        <div className="dia-grid">
          <button className="dia-card" onClick={() => navigate('/app/plan')}>
            <div className="dia-icon" style={{ background: 'var(--tlx)' }}>🥗</div>
            <span className="dia-name">Dieta</span>
            <span className="dia-sub">{dietCardSub}</span>
          </button>
          <button className="dia-card" onClick={() => navigate('/app/plan')}>
            <div className="dia-icon" style={{ background: 'var(--exx)' }}>🏋️</div>
            <span className="dia-name">Ejercicio</span>
            <span className="dia-sub">Ver rutina</span>
          </button>
          <button className="dia-card" onClick={() => navigate('/app/plan')}>
            <div className="dia-icon" style={{ background: 'var(--txx)' }}>💊</div>
            <span className="dia-name">Tratamiento</span>
            <span className="dia-sub">Ver pauta</span>
          </button>
        </div>

        {/* ── Cocina ── */}
        <button className="kitchen-card" onClick={() => navigate('/app/cocina')}>
          <p className="kitchen-label">✦ TU COCINA HOY</p>
          <p className="kitchen-title">Sube tu lista o ticket</p>
          <div className="kitchen-chips">
            {['Recetas del nutricionista', 'Sin IA todavía'].map(ch => (
              <span key={ch} className="kitchen-chip">{ch}</span>
            ))}
          </div>
        </button>

        {/* ── HOY (anillos) ── */}
        <p className="section-label" style={{ marginBottom: 10 }}>HOY</p>
        <div className="rings-row">
          <div className="ring-card">
            <Ring pct={0} />
            <span className="ring-val">—</span>
            <span className="ring-sub">de {targetKcal} kcal</span>
          </div>
          <div className="ring-card">
            <Ring pct={0} />
            <span className="ring-val">—</span>
            <span className="ring-sub">agua registrada</span>
          </div>
          <div className="ring-card">
            <Ring pct={adhPct} color="var(--gd)" />
            <span className="ring-val">{adhLabel}</span>
            <span className="ring-sub">adherencia</span>
          </div>
        </div>

        {/* ── Accesos rápidos ── */}
        <p className="section-label" style={{ marginBottom: 10 }}>ACCESOS RÁPIDOS</p>
        <div className="quick-grid">
          {[
            { icon: '💬', label: 'Hablar con mi nutricionista', route: '/app/chat' },
            { icon: '📋', label: 'Mi plan completo',            route: '/app/plan' },
            { icon: '💊', label: 'Mi tratamiento',              route: '/app/plan' },
            { icon: '📊', label: 'Mi progreso',                 route: '/app/perfil' },
          ].map(q => (
            <button key={q.label} className="quick-card" onClick={() => navigate(q.route)}>
              <span className="quick-icon">{q.icon}</span>
              <span className="quick-label">{q.label}</span>
            </button>
          ))}
        </div>

        {/* ── Consejo del nutricionista ── */}
        <div className="tip-card">
          <span className="tip-icon">💡</span>
          <p className="tip-text">
            <strong>Consejo de tu nutricionista:</strong>{' '}
            recuerda beber un vaso de agua antes de cada comida. Te ayuda con la saciedad.
          </p>
        </div>
      </div>
    </div>
  )
}
