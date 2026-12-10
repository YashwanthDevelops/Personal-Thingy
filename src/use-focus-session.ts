import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusTimerSession, FocusTimerSnapshot } from '../shared/focus-timer.ts'

export function useFocusSession(enabled: boolean) {
  const [session, setSession] = useState<FocusTimerSession | null>()
  const [syncError, setSyncError] = useState('')
  const updatedAt = useRef(-1)
  const writing = useRef(false)

  const apply = useCallback((snapshot: FocusTimerSnapshot) => {
    if (snapshot.updatedAt <= updatedAt.current) return
    updatedAt.current = snapshot.updatedAt
    setSession(snapshot.session)
    setSyncError('')
  }, [])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (writing.current) return
    try {
      const response = await fetch('/api/timer', { cache: 'no-store', signal })
      if (!response.ok) throw new Error('Timer sync is unavailable. Check your connection.')
      apply(await response.json() as FocusTimerSnapshot)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setSyncError(error instanceof Error ? error.message : 'Timer sync is unavailable.')
    }
  }, [apply])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    void refresh(controller.signal)
    const interval = window.setInterval(() => void refresh(controller.signal), 1000)
    const onVisible = () => { if (!document.hidden) void refresh(controller.signal) }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, refresh])

  const saveSession = useCallback(async (next: FocusTimerSession | null) => {
    if (writing.current) return false
    writing.current = true
    setSession(next)
    setSyncError('')
    let shouldRefresh = false
    try {
      const response = await fetch('/api/timer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: next }),
      })
      if (!response.ok) throw new Error('Timer change could not sync. Check your connection.')
      apply(await response.json() as FocusTimerSnapshot)
      return true
    } catch (error) {
      shouldRefresh = true
      setSyncError(error instanceof Error ? error.message : 'Timer change could not sync.')
      return false
    } finally {
      writing.current = false
      if (shouldRefresh) void refresh()
    }
  }, [apply, refresh])

  return { session, syncError, saveSession }
}
