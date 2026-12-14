import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import './SidePanel.css'

type Props = {
  /** Small capitals line above the title, e.g. "QUICK CAPTURE". */
  label: string
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * A panel that slides in from the right over a dimmed page.
 * Esc or the dimmed area closes it; focus goes in, and back where it was after.
 */
export function SidePanel({ label, title, onClose, children }: Props) {
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    const first =
      panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel?.querySelector<HTMLElement>('textarea, input, select')
    ;(first ?? panel)?.focus()
    return () => before?.focus?.()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <button type="button" className="side-panel__scrim" aria-label={`Close ${title}`} tabIndex={-1} onClick={onClose} />
      <aside ref={panelRef} className="side-panel" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="side-panel__head">
          <div className="side-panel__titles">
            <span className="label label--accent">{label}</span>
            <h2 className="side-panel__title">{title}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} stroke={2} />
          </button>
        </div>
        {children}
      </aside>
    </>
  )
}
