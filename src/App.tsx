import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoadingScreen } from './components/LoadingScreen'

// Auth
import { Login } from './routes/auth/Login'
import { Register } from './routes/auth/Register'
import { Callback } from './routes/auth/Callback'

// Nutricionista
import { NutriLayout } from './routes/nutri/Layout'
import { NutriOnboarding } from './routes/nutri/Onboarding'
import { NutriHome } from './routes/nutri/Home'
import { NutriPaciente } from './routes/nutri/Paciente'
import { NutriPacientes } from './routes/nutri/Pacientes'
import { NutriLibrary } from './routes/nutri/Library'
import { NutriChat } from './routes/nutri/Chat'

// App paciente
import { AppLayout } from './routes/app/Layout'
import { AppOnboarding } from './routes/app/Onboarding'
import { AppHome } from './routes/app/Home'
import { AppPlan } from './routes/app/Plan'
import { AppCocina } from './routes/app/Cocina'
import { AppReminders } from './routes/app/Reminders'
import { AppChat } from './routes/app/Chat'
import { AppProfile } from './routes/app/Profile'
import { AppCheckin } from './routes/app/Checkin'
import { AppProgress } from './routes/app/Progress'

function RootRedirect() {
  const { user, profile, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (profile?.role === 'nutritionist') {
    // Sin clínica → onboarding (crea la clínica y activa el rol)
    if (!profile.clinic_id) return <Navigate to="/nutri/onboarding" replace />
    return <Navigate to="/nutri" replace />
  }
  if (profile?.role === 'patient') return <Navigate to="/app" replace />
  return <Navigate to="/login" replace />
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Root → smart redirect */}
        <Route path="/" element={<RootRedirect />} />

        {/* Auth */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/callback" element={<Callback />} />

        {/* Nutricionista panel */}
        <Route
          path="/nutri"
          element={
            <ProtectedRoute requiredRole="nutritionist">
              <NutriLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<NutriHome />} />
          <Route path="pacientes" element={<NutriPacientes />} />
          <Route path="paciente/:id" element={<NutriPaciente />} />
          <Route path="biblioteca" element={<NutriLibrary />} />
          <Route path="chat" element={<NutriChat />} />
        </Route>

        {/* Onboarding nutricionista (fuera del Layout para no mostrar nav) */}
        <Route
          path="/nutri/onboarding"
          element={
            <ProtectedRoute requiredRole="nutritionist">
              <NutriOnboarding />
            </ProtectedRoute>
          }
        />

        {/* App paciente */}
        <Route
          path="/app"
          element={
            <ProtectedRoute requiredRole="patient">
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AppHome />} />
          <Route path="plan" element={<AppPlan />} />
          <Route path="cocina" element={<AppCocina />} />
          <Route path="recordatorios" element={<AppReminders />} />
          <Route path="chat" element={<AppChat />} />
          <Route path="perfil" element={<AppProfile />} />
          <Route path="checkin" element={<AppCheckin />} />
          <Route path="progreso" element={<AppProgress />} />
        </Route>

        {/* Onboarding paciente (fuera del Layout) */}
        <Route
          path="/app/onboarding"
          element={
            <ProtectedRoute requiredRole="patient">
              <AppOnboarding />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
