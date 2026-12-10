import { useCallback, useEffect, useRef, useState } from 'react'
import { Excalidraw, serializeAsJSON } from '@excalidraw/excalidraw'
import type { ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types'
import '@excalidraw/excalidraw/index.css'
import { ApiError, formatError, request } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'

type SaveState = 'loading' | 'saved' | 'saving' | 'error'

function savedLabel(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(timestamp)
}

export function Board() {
  const [initialData, setInitialData] = useState<ExcalidrawInitialDataState | null>(null)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('loading')
  const [lastSaved, setLastSaved] = useState<number>()
  const saveTimer = useRef<number | undefined>(undefined)
  const latestScene = useRef<string | undefined>(undefined)
  const savedScene = useRef<string | undefined>(undefined)
  const pendingScene = useRef<string | undefined>(undefined)
  const saving = useRef(false)

  const flushSave = useCallback(async () => {
    if (saving.current || !pendingScene.current) return
    saving.current = true
    while (pendingScene.current) {
      const serialized = pendingScene.current
      pendingScene.current = undefined
      try {
        const response = await request('board', { scene: JSON.parse(serialized) })
        const result = await response.json() as { updatedAt: number }
        savedScene.current = serialized
        setLastSaved(result.updatedAt)
        setSaveState('saved')
      } catch {
        // Keep the latest scene in memory so the next edit can retry it.
        pendingScene.current = latestScene.current
        setSaveState('error')
        break
      }
    }
    saving.current = false
  }, [])

  useEffect(() => {
    let cancelled = false
    request('board').then(response => response.json() as Promise<{ scene: ExcalidrawInitialDataState | null; updatedAt: number | null }>)
      .then(result => {
        if (cancelled) return
        setInitialData(result.scene)
        setLastSaved(result.updatedAt ?? undefined)
        setSaveState(result.updatedAt ? 'saved' : 'loading')
        setReady(true)
      })
      .catch(error => {
        if (cancelled) return
        setLoadError(formatError(error))
        setReady(false)
      })
    return () => {
      cancelled = true
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      if (latestScene.current && latestScene.current !== savedScene.current) {
        pendingScene.current = latestScene.current
        void flushSave()
      }
    }
  }, [flushSave])

  const onChange = useCallback((elements: Parameters<typeof serializeAsJSON>[0], appState: Parameters<typeof serializeAsJSON>[1], files: Parameters<typeof serializeAsJSON>[2]) => {
    const serialized = serializeAsJSON(elements, appState, files, 'local')
    if (serialized === savedScene.current) return
    if (serialized === latestScene.current && (saveTimer.current !== undefined || saving.current)) return
    latestScene.current = serialized
    pendingScene.current = serialized
    setSaveState('saving')
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => { void flushSave() }, 700)
  }, [flushSave])

  const retryLoad = () => {
    setLoadError('')
    setSaveState('loading')
    request('board').then(response => response.json() as Promise<{ scene: ExcalidrawInitialDataState | null; updatedAt: number | null }>)
      .then(result => {
        setInitialData(result.scene)
        setLastSaved(result.updatedAt ?? undefined)
        setReady(true)
      })
      .catch(error => setLoadError(formatError(error)))
  }

  const saveMessage = saveState === 'loading' ? 'Ready'
    : saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved' : 'Saved'

  return <main className="page board-page view-panel">
    {loadError ? <section className="planner-panel board-load-error" role="alert">
      <p>{loadError}</p>
      <GlassButton className="surface-control" onClick={retryLoad}>Try again</GlassButton>
    </section> : ready ? <section className="board-panel planner-panel" aria-label="Momentum drawing board">
      <div className="board-editor"><Excalidraw name="Momentum Board" theme="light" initialData={initialData} onChange={onChange} /></div>
      <span className={`board-save-indicator${saveState === 'error' ? ' is-error' : ''}`} role="status" aria-live="polite">
        <span aria-hidden="true" />{saveMessage}{lastSaved && saveState === 'saved' ? ` · ${savedLabel(lastSaved)}` : ''}
      </span>
    </section> : <p className="screen-reader" role="status">Opening your saved board…</p>}
  </main>
}
