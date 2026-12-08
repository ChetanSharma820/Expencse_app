import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export function useAuth() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true)
      } else if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') {
        setIsRecovery(false)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const clearRecovery = () => setIsRecovery(false)

  const logout = async () => {
    setIsRecovery(false)
    setSession(null)
    await supabase.auth.signOut({ scope: 'local' })
  }

  return { session, loading, isRecovery, clearRecovery, logout }
}
