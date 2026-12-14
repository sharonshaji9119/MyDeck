import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { InboxKind } from '../api/inbox'
import { CapturePanel } from '../components/CapturePanel'

type CaptureApi = {
  open: (kind?: InboxKind) => void
  close: () => void
  isOpen: boolean
}

const CaptureContext = createContext<CaptureApi | null>(null)

/** Quick capture from any page: the + Capture button, or Alt+N. */
export function CaptureProvider({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<InboxKind | null>(null)
  const [saved, setSaved] = useState(false)

  const open = useCallback((k: InboxKind = 'note') => setKind(k), [])
  const close = useCallback(() => setKind(null), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setKind((current) => current ?? 'note')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 2600)
    return () => window.clearTimeout(timer)
  }, [saved])

  const onSaved = useCallback(() => {
    setKind(null)
    setSaved(true)
  }, [])

  const api = useMemo(() => ({ open, close, isOpen: kind !== null }), [open, close, kind])

  return (
    <CaptureContext.Provider value={api}>
      {children}
      {kind && <CapturePanel initialKind={kind} onClose={close} onSaved={onSaved} />}
      <div className="toast-zone" role="status" aria-live="polite">
        {saved && <span className="toast">Saved to Inbox.</span>}
      </div>
    </CaptureContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCapture(): CaptureApi {
  const api = useContext(CaptureContext)
  if (!api) throw new Error('useCapture must be used inside <CaptureProvider>')
  return api
}
