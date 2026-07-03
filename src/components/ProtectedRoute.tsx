import { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LoadingScreen } from './LoadingScreen'

interface Props {
  children: ReactNode
  requiredRole?: 'nutritionist' | 'patient'
}

export function ProtectedRoute({ children, requiredRole }: Props) {
  const { user, profile, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (!profile) return <LoadingScreen message="Cargando perfil..." />

  if (requiredRole && profile.role !== requiredRole) {
    // Wrong role → send to their correct side
    if (profile.role === 'nutritionist') return <Navigate to="/nutri" replace />
    return <Navigate to="/app" replace />
  }

  return <>{children}</>
}
