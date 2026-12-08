import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'

const IDLE_TIMEOUT_MS = 0 * 60 * 1000 // 2 minutes
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click']

export function useIdleLogout(enabled, onIdleLogout) {
  const timerRef = useRef(null)
  const onIdleRef = useRef(onIdleLogout)

  useEffect(() => {
    onIdleRef.current = onIdleLogout
  }, [onIdleLogout])

  useEffect(() => {
    if (!enabled) return

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(async () => {
        await supabase.auth.signOut()
        if (onIdleRef.current) onIdleRef.current()
      }, IDLE_TIMEOUT_MS)
    }

    resetTimer()
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }))

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, resetTimer))
    }
  }, [enabled])
}
