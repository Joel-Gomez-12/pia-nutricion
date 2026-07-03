import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { LoadingScreen } from '../../components/LoadingScreen'

export function Callback() {
  const navigate = useNavigate()

  useEffect(() => {
    // Supabase auto-processes the token in the URL (detectSessionInUrl: true).
    // We subscribe to the SIGNED_IN event and then redirect to root.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        navigate('/', { replace: true })
      } else if (event === 'SIGNED_OUT') {
        navigate('/login', { replace: true })
      }
    })

    // Also check if session is already established (e.g. page reload on callback URL)
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate('/', { replace: true })
    })

    return () => subscription.unsubscribe()
  }, [navigate])

  return <LoadingScreen message="Iniciando sesión..." />
}
