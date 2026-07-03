import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { Reminder } from '../../types'

// ─── Category config (maps DB category → UI) ─────────────────────────────────

interface CatConfig {
  icon: string
  colorClass: string
  label: string
  pushTitle: string
}

const CAT_CONFIG: Record<string, CatConfig> = {
  comidas:     { icon: '🍽', colorClass: 'e-diet', label: 'Comidas',     pushTitle: '🍽 Es la hora de comer' },
  ejercicio:   { icon: '🏃', colorClass: 'e-ex',   label: 'Ejercicio',   pushTitle: '🏃 Toca moverse' },
  tratamiento: { icon: '💊', colorClass: 'e-tx',   label: 'Tratamiento', pushTitle: '💊 Tu toma de ahora' },
  agua:        { icon: '💧', colorClass: 'e-ex',   label: 'Hidratación', pushTitle: '💧 Bebe agua' },
}

const CAT_ORDER = ['comidas', 'ejercicio', 'tratamiento', 'agua']

// ─── Helpers ──────────────────────────────────────────────────────────────────

function groupByCategory(rems: Reminder[]): { cat: string; items: Reminder[] }[] {
  const map: Record<string, Reminder[]> = {}
  for (const r of rems) {
    const c = r.category ?? 'otros'
    if (!map[c]) map[c] = []
    map[c].push(r)
  }
  const ordered = CAT_ORDER.filter(c => map[c]?.length).map(c => ({ cat: c, items: map[c] }))
  const others  = Object.keys(map).filter(c => !CAT_ORDER.includes(c)).map(c => ({ cat: c, items: map[c] }))
  return [...ordered, ...others]
}

// ─── Push overlay data ────────────────────────────────────────────────────────

interface PushData {
  icon: string
  title: string
  body: string
}

// ─── Component ────────────────────────────────────────────────────────────────

type NotifPerm = 'default' | 'granted' | 'denied' | 'unsupported'

export function AppReminders() {
  const { user } = useAuth()

  const [patientId,   setPatientId]   = useState<string | null>(null)
  const [reminders,   setReminders]   = useState<Reminder[]>([])
  const [loading,     setLoading]     = useState(true)
  const [notifPerm,   setNotifPerm]   = useState<NotifPerm>('default')
  const [pushVisible, setPushVisible] = useState(false)
  const [pushData,    setPushData]    = useState<PushData | null>(null)
  const [demoDone,    setDemoDone]    = useState(false)

  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Init ────────────────────────────────────────────────────────────────

  useEffect(() => {
    // Check notification permission
    if (!('Notification' in window)) setNotifPerm('unsupported')
    else setNotifPerm(Notification.permission as NotifPerm)

    async function load() {
      if (!user) return

      const { data: pat } = await supabase
        .from('patients')
        .select('id')
        .eq('profile_id', user.id)
        .maybeSingle()

      if (!pat) { setLoading(false); return }
      setPatientId(pat.id)

      const { data: rems } = await supabase
        .from('reminders')
        .select('*')
        .eq('patient_id', pat.id)
        .order('sort')

      setReminders((rems ?? []) as Reminder[])
      setLoading(false)

      // Auto-demo on first open (like the skill pattern)
      if (!demoDone && rems?.length) {
        setDemoDone(true)
        setTimeout(() => triggerPush((rems as Reminder[]).find(r => r.enabled) ?? (rems as Reminder[])[0]), 1200)
      }
    }

    load()
  }, [user])

  // ── Notification permission ──────────────────────────────────────────────

  async function requestPermission() {
    if (!('Notification' in window)) return
    const result = await Notification.requestPermission()
    setNotifPerm(result as NotifPerm)
  }

  // ── In-app push overlay ──────────────────────────────────────────────────

  function triggerPush(rem: Reminder | undefined) {
    if (!rem) return
    const cat = CAT_CONFIG[rem.category] ?? { icon: '🔔', pushTitle: rem.label }
    const pd: PushData = {
      icon:  cat.icon,
      title: cat.pushTitle,
      body:  `${rem.label}${rem.body ? ' · ' + rem.body : ''}`,
    }
    setPushData(pd)
    setPushVisible(true)

    clearTimeout(pushTimerRef.current ?? undefined)
    pushTimerRef.current = setTimeout(() => setPushVisible(false), 4500)

    // Also fire real Web Notification if permission granted
    if (notifPerm === 'granted') {
      try {
        new Notification(cat.pushTitle, {
          body: rem.body ?? rem.label,
          icon: '/icons/icon-192x192.png',
        })
      } catch (_) { /* permission may have changed */ }
    }

    try { if (navigator.vibrate) navigator.vibrate(40) } catch (_) {}
  }

  function demoPush() {
    const enabled = reminders.find(r => r.enabled) ?? reminders[0]
    if (enabled) {
      triggerPush(enabled)
    } else {
      // Demo without real data
      setPushData({ icon: '🍽', title: '🍽 Es la hora de comer', body: 'Bowl de quinoa, pollo y aguacate' })
      setPushVisible(true)
      clearTimeout(pushTimerRef.current ?? undefined)
      pushTimerRef.current = setTimeout(() => setPushVisible(false), 4500)
    }
  }

  // ── Toggle ───────────────────────────────────────────────────────────────

  async function toggleReminder(rem: Reminder) {
    const newEnabled = !rem.enabled
    // Optimistic update
    setReminders(prev => prev.map(r => r.id === rem.id ? { ...r, enabled: newEnabled } : r))
    // DB update
    await supabase.from('reminders').update({ enabled: newEnabled }).eq('id', rem.id)
    // If enabling, show demo push for this reminder
    if (newEnabled) triggerPush({ ...rem, enabled: true })

    // FASE 2: programar notificación real en el servidor (service worker + push API)
  }

  // ── Derived ──────────────────────────────────────────────────────────────

  const groups = groupByCategory(reminders)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="rem-page">

      {/* ── In-app push overlay ── */}
      <div className={`push-overlay${pushVisible ? ' show' : ''}`} onClick={() => setPushVisible(false)}>
        {pushData && (
          <>
            <div className="push-ic-box">{pushData.icon}</div>
            <div className="push-content">
              <div className="push-header">
                <strong>PIA NUTRICIÓN</strong>
                <span>ahora</span>
              </div>
              <div className="push-title">{pushData.title}</div>
              <div className="push-body">{pushData.body}</div>
            </div>
          </>
        )}
      </div>

      {/* Page header */}
      <div className="rem-hdr">
        <p className="rem-kicker">NO TE PIERDAS NADA</p>
        <h1 className="rem-title">Recordatorios</h1>
        <p className="rem-subtitle">Comidas, ejercicio y tratamiento, a su hora</p>
      </div>

      <div className="rem-body">
        {/* Notification permission banner */}
        {notifPerm === 'default' && (
          <div className="rem-perm-banner">
            <span>🔔</span>
            <div>
              <strong>Activa las notificaciones</strong>
              <p>Para que los avisos lleguen aunque la app esté en segundo plano.</p>
            </div>
            <button className="rem-perm-btn" onClick={requestPermission}>Activar</button>
          </div>
        )}
        {notifPerm === 'denied' && (
          <div className="rem-perm-banner denied">
            <span>⚠️</span>
            <div>
              <strong>Notificaciones bloqueadas</strong>
              <p>Actívalas en los ajustes del navegador para recibir avisos.</p>
            </div>
          </div>
        )}

        {/* Intro card */}
        <div className="rem-intro-card">
          <span style={{ fontSize: 22 }}>🔔</span>
          <div>
            <div className="rem-intro-title">Tu plan, sin pensar</div>
            <div className="rem-intro-sub">Te avisamos cuando toca. Comer 5 veces al día es fácil si la app te lo recuerda.</div>
          </div>
        </div>

        {/* Demo button */}
        <button className="rem-try-btn" onClick={demoPush}>
          🔔 Probar un aviso ahora
        </button>

        {/* Loading */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="loading-spinner" />
          </div>
        ) : reminders.length === 0 ? (
          <div className="rem-empty">
            <div style={{ fontSize: 36, marginBottom: 10 }}>🔔</div>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: '1rem', color: 'var(--sft)', marginBottom: 6 }}>
              Sin avisos configurados
            </p>
            <p style={{ fontSize: 13, color: 'var(--mut)', lineHeight: 1.5 }}>
              Tu nutricionista configurará tus recordatorios personalizados.
            </p>
          </div>
        ) : (
          groups.map(({ cat, items }) => {
            const cfg = CAT_CONFIG[cat] ?? { icon: '🔔', label: cat, colorClass: '' }
            return (
              <div key={cat} className="rem-group">
                <div className="rem-group-label">{cfg.label}</div>
                {items.map(rem => (
                  <div key={rem.id} className={`rem${rem.enabled ? '' : ' off'}`}>
                    <div className={`rem-ic ${cfg.colorClass}`}>{cfg.icon}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="rem-n">{rem.label}</div>
                      {rem.body && <div className="rem-b">{rem.body}</div>}
                    </div>
                    {rem.time && <div className="rem-time">{rem.time}</div>}
                    <div
                      className={`sw${rem.enabled ? ' on' : ''}`}
                      role="switch"
                      aria-checked={rem.enabled}
                      onClick={() => toggleReminder(rem)}
                    />
                  </div>
                ))}
              </div>
            )
          })
        )}

        {/* Footer */}
        {reminders.length > 0 && (
          <p className="rem-footer">
            Los avisos llegan como notificación al móvil, aunque la app esté cerrada.{' '}
            {/* FASE 2: push real vía servidor */}
          </p>
        )}
      </div>
    </div>
  )
}
