import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useLang } from '../../context/LangContext'
import type { TKey } from '../../lib/i18n'

// ─── Nav SVG icons ────────────────────────────────────────────────────────────

function IcHome() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1H4a1 1 0 01-1-1z"/>
      <path d="M9 22V12h6v10"/>
    </svg>
  )
}

function IcPlan() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2"/>
      <line x1="9" y1="8"  x2="15" y2="8"/>
      <line x1="9" y1="12" x2="15" y2="12"/>
      <line x1="9" y1="16" x2="13" y2="16"/>
    </svg>
  )
}

function IcSearch() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7"/>
      <path d="M21 21l-4.35-4.35"/>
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

function IcProfile() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4"/>
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
    </svg>
  )
}

// ─── Nav items ────────────────────────────────────────────────────────────────

interface NavItem {
  path: string
  Icon: () => JSX.Element
  labelKey: TKey
  exact?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { path: '/app',        Icon: IcHome,    labelKey: 'nav.home',    exact: true },
  { path: '/app/plan',   Icon: IcPlan,    labelKey: 'nav.plan' },
  { path: '/app/cocina', Icon: IcSearch,  labelKey: 'nav.kitchen' },
  { path: '/app/chat',   Icon: IcChat,    labelKey: 'nav.chat' },
  { path: '/app/perfil', Icon: IcProfile, labelKey: 'nav.profile' },
]

// ─── Component ────────────────────────────────────────────────────────────────

export function AppLayout() {
  const { profile } = useAuth()
  const { t } = useLang()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (profile && !profile.full_name) {
      navigate('/app/onboarding', { replace: true })
    }
  }, [profile, navigate])

  function isActive(path: string, exact?: boolean) {
    if (exact) return location.pathname === path
    return location.pathname.startsWith(path)
  }

  return (
    <div className="app-shell">
      <div className="app-scroll">
        <Outlet />
      </div>

      <nav className="app-nav">
        {NAV_ITEMS.map(({ path, Icon, labelKey, exact }) => {
          const active = isActive(path, exact)
          return (
            <button
              key={path}
              className={`app-nb${active ? ' on' : ''}`}
              onClick={() => navigate(path)}
            >
              <span className="app-ni"><Icon /></span>
              <span className="app-nl">{t(labelKey)}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
