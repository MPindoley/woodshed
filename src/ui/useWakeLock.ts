import { useEffect } from 'react'
import { useSettings } from './settings'

/**
 * Keeps the screen on while the app is open, so a phone on the music stand doesn't dim mid-drill. Starts at the
 * first tap or key (or at once if the page was already used), and is taken again when the tab comes back.
 */
export function useWakeLock() {
  const on = useSettings((s) => s.keepAwake)
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let started = navigator.userActivation?.hasBeenActive ?? false
    let gone = false
    const take = () => {
      if (gone || !started || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      navigator.wakeLock.request('screen').then(
        (l) => (gone ? void l.release() : (lock = l)),
        () => {}, // Refused (battery saver, or not visible yet): the screen just dims as usual.
      )
    }
    const first = () => {
      started = true
      take()
    }
    window.addEventListener('pointerdown', first)
    window.addEventListener('keydown', first)
    document.addEventListener('visibilitychange', take)
    take()
    return () => {
      gone = true
      window.removeEventListener('pointerdown', first)
      window.removeEventListener('keydown', first)
      document.removeEventListener('visibilitychange', take)
      void lock?.release()
    }
  }, [on])
}
