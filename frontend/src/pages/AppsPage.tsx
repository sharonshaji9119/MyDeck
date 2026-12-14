import { useState } from 'react'
import type { FormEvent } from 'react'
import { useApps, useDeleteFolder, useFolders, useSaveFolder } from '../api/apps'
import type { App, AppKind, Folder } from '../api/apps'
import { errorMessage } from '../api/client'
import { AppCard } from '../components/AppCard'
import { AppForm } from '../components/AppForm'
import { ConfirmButton } from '../components/ConfirmButton'
import { Icon } from '../components/Icon'
import './pages.css'
import './step2.css'

type FolderPick = number | 'none' | undefined

/** Small inline form to name or rename a folder. */
function FolderNameForm({ folder, onDone }: { folder?: Folder; onDone: (saved?: Folder) => void }) {
  const [name, setName] = useState(folder?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveFolder()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the folder a name.')
      return
    }
    try {
      onDone(await save.mutateAsync({ id: folder?.id, name: name.trim() }))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="folder-form" onSubmit={onSubmit} noValidate>
      <label className="sr-only" htmlFor="folder-name">
        Folder name
      </label>
      <input autoComplete="off"
        id="folder-name"
        className="input"
        placeholder="Folder name, e.g. AI tools"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        autoFocus
      />
      <button type="submit" className="btn btn--primary" disabled={save.isPending}>
        {folder ? 'Rename' : 'Add folder'}
      </button>
      <button type="button" className="btn" onClick={() => onDone()}>
        Cancel
      </button>
      {error && (
        <p className="error folder-form__error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export function AppsPage() {
  const [folder, setFolder] = useState<FolderPick>(undefined)
  const [kind, setKind] = useState<AppKind | undefined>(undefined)
  const [editing, setEditing] = useState<App | 'new' | null>(null)
  const [folderForm, setFolderForm] = useState<'new' | 'rename' | null>(null)
  const folders = useFolders()
  const apps = useApps({ folder, kind })
  const removeFolder = useDeleteFolder()
  const current = typeof folder === 'number' ? folders.data?.find((f) => f.id === folder) : undefined

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">APPS & SITES · MOST USED FIRST</span>
          <h1 className="display">
            Apps &amp; sites<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Your websites and laptop software in folders, with a note on each.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
          <Icon name="plus" size={16} stroke={2.2} /> Add app
        </button>
      </div>

      <div className="filters">
        <div role="group" aria-label="Folders" className="filters__row">
          <button type="button" className={`pill${folder === undefined ? ' is-on' : ''}`} aria-pressed={folder === undefined} onClick={() => setFolder(undefined)}>
            All
          </button>
          {folders.data?.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`pill${folder === f.id ? ' is-on' : ''}`}
              aria-pressed={folder === f.id}
              onClick={() => setFolder(f.id)}
            >
              <Icon name="folder" size={15} /> {f.name} <span className="pill__count">{f.app_count}</span>
            </button>
          ))}
          <button type="button" className={`pill${folder === 'none' ? ' is-on' : ''}`} aria-pressed={folder === 'none'} onClick={() => setFolder('none')}>
            No folder
          </button>
          <button type="button" className="link-btn" onClick={() => setFolderForm('new')}>
            + New folder
          </button>
        </div>
        <div role="group" aria-label="Type" className="filters__row">
          {([undefined, 'website', 'software'] as (AppKind | undefined)[]).map((k) => (
            <button key={k ?? 'all'} type="button" className={`pill${kind === k ? ' is-on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'website' ? 'Websites' : k === 'software' ? 'Software' : 'Both'}
            </button>
          ))}
        </div>
      </div>

      {folderForm === 'new' && (
        <FolderNameForm
          onDone={(saved) => {
            setFolderForm(null)
            if (saved) setFolder(saved.id)
          }}
        />
      )}

      {current && folderForm !== 'new' && (
        <div className="folder-bar">
          {folderForm === 'rename' ? (
            <FolderNameForm folder={current} onDone={() => setFolderForm(null)} />
          ) : (
            <>
              <span className="folder-bar__name">
                <Icon name="folder" size={16} /> {current.name}
              </span>
              <button type="button" className="link-btn" onClick={() => setFolderForm('rename')}>
                Rename
              </button>
              <ConfirmButton
                className="link-btn"
                question={`Delete “${current.name}”? Its apps stay, under No folder.`}
                confirmLabel="Delete folder"
                onConfirm={() => removeFolder.mutate(current.id, { onSuccess: () => setFolder(undefined) })}
              >
                Delete folder
              </ConfirmButton>
            </>
          )}
        </div>
      )}

      {apps.isPending ? (
        <p className="muted">Loading your apps…</p>
      ) : apps.isError ? (
        <div className="error" role="alert">
          {errorMessage(apps.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void apps.refetch()}>
            Try again
          </button>
        </div>
      ) : apps.data.length === 0 ? (
        <p className="empty">
          {folder === undefined && !kind ? 'No apps yet. Add the websites and software you use most.' : 'Nothing here yet.'}
        </p>
      ) : (
        <ul className="app-grid" aria-label="Apps">
          {apps.data.map((app, i) => (
            <AppCard key={app.id} app={app} index={i} onEdit={setEditing} />
          ))}
        </ul>
      )}

      {editing && (
        <AppForm
          app={editing === 'new' ? undefined : editing}
          folders={folders.data ?? []}
          defaultFolder={typeof folder === 'number' ? folder : null}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
