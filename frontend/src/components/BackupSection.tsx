import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { apiFetch, errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'

type Restored = { total: number; mode: 'add' | 'replace' }

/** Download everything as one file, or bring a backup back. */
export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<File | null>(null)
  const [state, setState] = useState<{ kind: 'idle' | 'busy' } | { kind: 'done'; result: Restored } | { kind: 'error'; message: string }>({ kind: 'idle' })
  const client = useQueryClient()
  const { refresh } = useAuth()

  async function restore(mode: 'add' | 'replace') {
    if (!picked) return
    setState({ kind: 'busy' })
    const form = new FormData()
    form.append('file', picked)
    form.append('mode', mode)
    try {
      const result = await apiFetch<Restored>('/api/backup/restore/', { method: 'POST', body: form })
      setState({ kind: 'done', result })
      setPicked(null)
      await client.invalidateQueries()
      await refresh()
    } catch (err) {
      setState({ kind: 'error', message: errorMessage(err) })
    }
  }

  return (
    <section className="panel card in" style={{ ['--delay' as string]: '0.28s' }} aria-labelledby="backup-h">
      <h2 id="backup-h" className="panel__title">
        Backup
      </h2>
      <p className="muted panel__text">
        One file with everything you saved: projects, tasks, learning, apps, Inbox, your uploaded files and your look. Keep it somewhere safe, like
        your Google Drive. Passwords are never in it.
      </p>
      <a className="btn btn--primary panel__btn" href="/api/backup/" download>
        <Icon name="download" size={16} /> Download backup
      </a>

      <div className="backup-restore">
        <span className="panel__label">Restore from a backup</span>
        <input
          ref={fileRef}
          type="file"
          accept=".zip,application/zip"
          hidden
          aria-label="Choose a backup file"
          onChange={(e) => {
            setPicked(e.target.files?.[0] ?? null)
            setState({ kind: 'idle' })
            e.target.value = ''
          }}
        />
        {picked ? (
          <div className="backup-restore__row">
            <span className="backup-restore__file">
              <Icon name="archive" size={16} /> {picked.name}
            </span>
            <button type="button" className="btn" disabled={state.kind === 'busy'} onClick={() => void restore('add')}>
              Add to my data
            </button>
            <ConfirmButton
              className="btn"
              question="Replace everything in MyDeck with this backup? What you saved after it will be gone."
              confirmLabel="Replace everything"
              onConfirm={() => void restore('replace')}
            >
              Replace everything
            </ConfirmButton>
            <button type="button" className="link-btn" onClick={() => setPicked(null)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn panel__btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={16} /> Choose a backup file
          </button>
        )}
        {state.kind === 'busy' && <p className="muted">Restoring… this can take a moment with many files.</p>}
        {state.kind === 'done' && (
          <p className="ok" role="status">
            Done. {state.result.total} thing{state.result.total === 1 ? '' : 's'} restored
            {state.result.mode === 'replace' ? ', replacing what was there.' : '.'}
          </p>
        )}
        {state.kind === 'error' && (
          <p className="error" role="alert">
            {state.message}
          </p>
        )}
      </div>
    </section>
  )
}
