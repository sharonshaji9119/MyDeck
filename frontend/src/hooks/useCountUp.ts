import { useEffect, useState } from 'react'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts from 0 up to `target` with an ease-out curve. */
export function useCountUp(target: number, ms = 1200): number {
  const [value, setValue] = useState(() => (target === 0 || reducedMotion() ? target : 0))

  useEffect(() => {
    if (target === 0 || reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      setValue(target)
      return
    }
    let frame = 0
    let start: number | null = null
    const step = (now: number) => {
      if (start === null) start = now
      const p = Math.min(1, (now - start) / ms)
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])

  return value
}
