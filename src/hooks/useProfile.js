import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export function useProfile(session) {
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    if (!session?.user) {
      setProfile(null)
      return
    }

    let cancelled = false

    async function loadProfile() {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle()

      if (cancelled) return

      if (data) {
        setProfile(data)
        return
      }

      const fallback = {
        id: session.user.id,
        email: session.user.email,
        display_name:
          session.user.user_metadata?.display_name ||
          (session.user.email ? session.user.email.split('@')[0] : 'User'),
      }

      if (!error) {
        // Backfill missing profile row if user was created before trigger existed
        await supabase.from('profiles').upsert(fallback, { onConflict: 'id' })
      }

      if (!cancelled) setProfile(fallback)
    }

    loadProfile()
    return () => {
      cancelled = true
    }
  }, [session])

  return profile
}
