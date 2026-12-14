import { useState } from 'react'
import type { FormEvent } from 'react'
import { useDeleteApp, useSaveApp } from '../api/apps'
import type { App, AppDraft, AppKind, Folder } from '../api/apps'
import { errorMessage } from '../api/client'
import { normalizeUrl } from '../lib/format'
import { ConfirmButton } from './ConfirmButton'
import { SidePanel } from './SidePanel'

type Props = {
  /** The app to edit, or nothing to add a new one. */
  app?: App
  folders: Folder[]
  /** Folder to put a new app in (the one being looked at). */
  defaultFolder?: number | null
  onClose: () => void
}

/** Add or edit a website or a piece of software. Never asks for passwords. */
export function AppForm({ app, folders, defaultFolder = null, onClose }: Props) {
  const [draft, setDraft] = useState<AppDraft>(() => ({
    kind: app?.kind ?? 'website',
    name: app?.name ?? '',
    url: app?.url ?? '',
    download_url: app?.download_url ?? '',
    usage: app?.usage ?? '',
    note: app?.note ?? '',
    folder: app ? app.folder : defaultFolder,
    pinned: app?.pinned ?? false,
  }))
  const [error, setError] = useState<string | null>(null)
  const save = useSaveApp()
  const remove = useDeleteApp()
  const set = <K extends keyof AppDraft>(key: K, value: AppDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const software = draft.kind === 'software'

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!draft.name?.trim()) {
      setError('Give it a name.')
      return
    }
    try {
      await save.mutateAsync({
        ...draft,
        id: app?.id,
        name: draft.name.trim(),
        url: normalizeUrl(draft.url ?? ''),
        download_url: software ? normalizeUrl(draft.download_url ?? '') : '',
      })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function onDelete() {
    if (!app) return
    try {
      await remove.mutateAsync(app.id)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="APPS & SITES" title={app ? `Edit ${app.name}` : 'Add an app'} onClose={onClose}>
      <form className="app-form" onSubmit={onSubmit} noValidate>
        <fieldset className="choice">
          <legend>What is it?</legend>
          <div className="choice__row">
            {(['website', 'software'] as AppKind[]).map((k) => (
              <label key={k} className={`chip${draft.kind === k ? ' is-on' : ''}`}>
                <input type="radio" name="kind" value={k} checked={draft.kind === k} onChange={() => set('kind', k)} />
                {k === 'website' ? 'Website' : 'Laptop software'}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          Name
          <input autoComplete="off" className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} data-autofocus maxLength={100} />
        </label>

        <label className="field">
          {software ? 'Website (optional)' : 'Address'}
          <input
            className="input"
            inputMode="url"
            autoComplete="off"
            placeholder={software ? 'vscode.dev' : 'claude.ai'}
            value={draft.url}
            onChange={(e) => set('url', e.target.value)}
          />
        </label>

        {software && (
          <label className="field">
            Download link (optional)
            <input
              className="input"
              inputMode="url"
              autoComplete="off"
              value={draft.download_url}
              onChange={(e) => set('download_url', e.target.value)}
            />
          </label>
        )}

        <label className="field">
          Folder
          <select
            className="input"
            value={draft.folder ?? ''}
            onChange={(e) => set('folder', e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">No folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          What I use it for
          <input autoComplete="off" className="input" value={draft.usage} onChange={(e) => set('usage', e.target.value)} maxLength={200} />
        </label>

        <label className="field">
          Note
          <textarea autoComplete="off" className="input" rows={4} value={draft.note} onChange={(e) => set('note', e.target.value)} />
          <span className="field__hint">Plans, tips, which account you use. Never put passwords here.</span>
        </label>

        <label className="check">
          <input type="checkbox" checked={draft.pinned} onChange={(e) => set('pinned', e.target.checked)} />
          Pin it on Home
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="app-form__actions">
          <button type="submit" className="btn btn--primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : app ? 'Save changes' : 'Add app'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {app && (
            <ConfirmButton className="btn app-form__delete" question={`Delete ${app.name}?`} onConfirm={() => void onDelete()}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </SidePanel>
  )
}
