import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export function useProfile(session) {
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    if (!session) {
      setProfile(null)
      return
    }

    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setProfile(data || null))
  }, [session])

  return profile
}
