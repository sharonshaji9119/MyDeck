import { useState } from 'react'
import type { ReactNode } from 'react'

type Props = {
  /** What the first button says, e.g. "Delete". */
  children: ReactNode
  /** The question shown before anything happens. */
  question: string
  confirmLabel?: string
  onConfirm: () => void
  className?: string
  ariaLabel?: string
  disabled?: boolean
}

/** A button that asks "are you sure?" in place before doing something that can't be undone. */
export function ConfirmButton({ children, question, confirmLabel = 'Yes, delete', onConfirm, className, ariaLabel, disabled }: Props) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button type="button" className={className} aria-label={ariaLabel} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
      </button>
    )
  }
  return (
    <span className="confirm" role="group" aria-label={question}>
      <span className="confirm__q">{question}</span>
      <button
        type="button"
        className="btn confirm__yes"
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="btn" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  )
}
