import { useEffect, useRef } from 'react'

const IDLE_TIMEOUT_MS = 2 * 60 * 1000 // 2 minutes (120,000 ms)
const CHECK_INTERVAL_MS = 5000
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click']

export function useIdleLogout(enabled, onIdleLogout) {
  const lastActivityRef = useRef(Date.now())
  const onIdleRef = useRef(onIdleLogout)

  useEffect(() => {
    onIdleRef.current = onIdleLogout
  }, [onIdleLogout])

  useEffect(() => {
    if (!enabled) return

    lastActivityRef.current = Date.now()

    const markActive = () => {
      lastActivityRef.current = Date.now()
    }

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }))

    const intervalId = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        clearInterval(intervalId)
        if (onIdleRef.current) onIdleRef.current()
      }
    }, CHECK_INTERVAL_MS)

    return () => {
      clearInterval(intervalId)
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, markActive))
    }
  }, [enabled])
}
