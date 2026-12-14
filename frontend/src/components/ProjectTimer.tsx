import { useEffect, useState } from 'react'
import { errorMessage } from '../api/client'
import { clock, useRunningTimer, useStartTimer, useStopTimer } from '../api/activity'
import { Icon } from './Icon'

/** Start or stop the timer for one project. Starting it stops any other running timer. */
export function ProjectTimer({ projectId, projectName }: { projectId: number; projectName: string }) {
  const running = useRunningTimer()
  const start = useStartTimer()
  const stop = useStopTimer()
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState<string | null>(null)
  const entry = running.data
  const mine = entry && entry.project === projectId

  useEffect(() => {
    if (!mine) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [mine])

  const seconds = mine ? Math.max(0, Math.floor((now - new Date(entry.started_at).getTime()) / 1000)) : 0

  async function toggle() {
    setError(null)
    try {
      if (mine) await stop.mutateAsync(undefined)
      else await start.mutateAsync(projectId)
      setNow(Date.now())
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className={`timer${mine ? ' is-on' : ''}`}>
      <button
        type="button"
        className={`btn${mine ? ' btn--primary' : ''}`}
        disabled={start.isPending || stop.isPending || running.isPending}
        onClick={() => void toggle()}
        aria-label={mine ? `Stop the timer for ${projectName}` : `Start the timer for ${projectName}`}
      >
        <Icon name={mine ? 'stop' : 'play'} size={15} /> {mine ? 'Stop' : 'Start timer'}
      </button>
      {mine && (
        <span className="timer__clock" role="timer" aria-live="off">
          {clock(seconds)}
        </span>
      )}
      {entry && !mine && <span className="muted timer__other">Running on {entry.project_name}</span>}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
