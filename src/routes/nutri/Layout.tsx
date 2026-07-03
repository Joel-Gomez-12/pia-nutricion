import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { LoadingScreen } from '../../components/LoadingScreen'
import type { Clinic } from '../../types'

// ─── Nav icons ────────────────────────────────────────────────────────────────

function IcHome() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1H4a1 1 0 01-1-1z"/>
      <path d="M9 22V12h6v10"/>
    </svg>
  )
}

function IcPatients() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
    </svg>
  )
}

function IcFile() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  )
}

function IcLibrary() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20"/>
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>
    </svg>
  )
}

function IcChat() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
    </svg>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NutriLayout() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [clinic, setClinic] = useState<Clinic | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    async function checkClinic() {
      if (!profile?.clinic_id) {
        navigate('/nutri/onboarding', { replace: true })
        return
      }
      const { data } = await supabase
        .from('clinics')
        .select('*')
        .eq('id', profile.clinic_id)
        .single()
      setClinic(data ?? null)
      setChecking(false)
    }
    if (profile) checkClinic()
  }, [profile, navigate])

  if (checking) return <LoadingScreen />

  const pth = location.pathname

  const NAV = [
    {
      label: 'Inicio',
      Icon: IcHome,
      active: pth === '/nutri',
      onClick: () => navigate('/nutri'),
    },
    {
      label: 'Pacientes',
      Icon: IcPatients,
      active: pth.startsWith('/nutri/pacientes'),
      onClick: () => navigate('/nutri/pacientes'),
    },
    {
      label: 'Ficha',
      Icon: IcFile,
      active: pth.startsWith('/nutri/paciente/'),
      onClick: () => {
        const last = sessionStorage.getItem('pia_last_patient')
        navigate(last ? `/nutri/paciente/${last}` : '/nutri')
      },
    },
    {
      label: 'Biblioteca',
      Icon: IcLibrary,
      active: pth.startsWith('/nutri/biblioteca'),
      onClick: () => navigate('/nutri/biblioteca'),
    },
    {
      label: 'Chat',
      Icon: IcChat,
      active: pth.startsWith('/nutri/chat'),
      onClick: () => navigate('/nutri/chat'),
    },
  ]

  return (
    <div className="app-shell">
      <div className="app-scroll">
        <Outlet context={{ clinic, profile }} />
      </div>

      <nav className="app-nav">
        {NAV.map(({ label, Icon, active, onClick }) => (
          <button
            key={label}
            className={`app-nb${active ? ' on' : ''}`}
            onClick={onClick}
          >
            <span className="app-ni"><Icon /></span>
            <span className="app-nl">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
