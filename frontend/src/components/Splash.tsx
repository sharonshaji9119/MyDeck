import type { ReactNode } from 'react'
import './Splash.css'

/** Full-screen centred message with the MyDeck mark and a soft spinner. */
export function Splash({ children }: { children?: ReactNode }) {
  return (
    <div className="splash" role="status" aria-live="polite">
      <div className="splash__mark" aria-hidden="true">
        M
      </div>
      <div className="splash__spinner" aria-hidden="true" />
      {children ?? <span className="sr-only">Loading MyDeck…</span>}
    </div>
  )
}
