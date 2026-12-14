import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Splash } from './Splash'

type Props = {
  children: ReactNode
  retryMs?: number
  messageAfterMs?: number
  giveUpMs?: number
}

/**
 * Free servers fall asleep when nobody uses them; the first visit can take
 * 30–60 seconds. This waits for the server, explains the wait, and keeps
 * trying, instead of showing a broken page.
 */
export function WakeGate({ children, retryMs = 3000, messageAfterMs = 2500, giveUpMs = 90_000 }: Props) {
  const [state, setState] = useState<'checking' | 'ready' | 'failed'>('checking')
  const [slow, setSlow] = useState(false)
  const timers = useRef<number[]>([])
  const [attempt, setAttempt] = useState(0)

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  useEffect(() => {
    let cancelled = false
    const started = Date.now()
    timers.current.push(window.setTimeout(() => !cancelled && setSlow(true), messageAfterMs))

    const check = async () => {
      // No internet at all: don't wait for the server, open the saved copy.
      if (!navigator.onLine) {
        clearTimers()
        setState('ready')
        return
      }
      try {
        const res = await fetch('/api/health/', { credentials: 'include' })
        if (res.ok) {
          if (!cancelled) {
            clearTimers()
            setState('ready')
          }
          return
        }
      } catch {
        // Server not reachable yet: keep waiting.
      }
      if (cancelled) return
      if (Date.now() - started + retryMs > giveUpMs) {
        clearTimers()
        setState('failed')
        return
      }
      timers.current.push(window.setTimeout(check, retryMs))
    }
    void check()

    return () => {
      cancelled = true
      clearTimers()
    }
  }, [attempt, retryMs, messageAfterMs, giveUpMs])

  const tryAgain = useCallback(() => {
    setState('checking')
    setSlow(false)
    setAttempt((n) => n + 1)
  }, [])

  if (state === 'ready') return <>{children}</>

  if (state === 'failed') {
    return (
      <Splash>
        <h1 className="display" style={{ fontSize: 26 }}>
          MyDeck isn’t answering
        </h1>
        <p className="muted">The server didn’t wake up in time. Check your internet, then try again.</p>
        <button type="button" className="btn btn--primary" onClick={tryAgain}>
          Try again
        </button>
        {navigator.serviceWorker?.controller && (
          <button type="button" className="btn" onClick={() => setState('ready')}>
            View the saved copy
          </button>
        )}
      </Splash>
    )
  }

  return (
    <Splash>
      {slow ? (
        <>
          <h1 className="display" style={{ fontSize: 26 }}>
            Waking up <span className="accent">MyDeck…</span>
          </h1>
          <p className="muted">Free servers sleep when unused. The first open of the day can take up to a minute.</p>
        </>
      ) : (
        <span className="sr-only">Loading MyDeck…</span>
      )}
    </Splash>
  )
}
