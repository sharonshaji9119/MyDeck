import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { PROJECT_STATUS, useDeleteProject, useSaveProject } from '../api/work'
import type { Project, ProjectDraft, ProjectLink, ProjectStatus } from '../api/work'
import { normalizeUrl } from '../lib/format'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'
import { SidePanel } from './SidePanel'

type Props = { project?: Project; onClose: () => void; onSaved?: (p: Project) => void; onDeleted?: () => void }

/** Add or edit a project: name, status, progress, tech and links. */
export function ProjectForm({ project, onClose, onSaved, onDeleted }: Props) {
  const [draft, setDraft] = useState<ProjectDraft>(() => ({
    name: project?.name ?? '',
    description: project?.description ?? '',
    status: project?.status ?? 'active',
    // Counted progress is worked out from the ticks, so it is not saved from here.
    ...(project?.auto_progress ? {} : { progress: project?.progress ?? 0 }),
    tech: project?.tech ?? '',
    notes: project?.notes ?? '',
  }))
  const [links, setLinks] = useState<ProjectLink[]>(() => (project?.links.length ? project.links : [{ label: '', url: '' }]))
  const [error, setError] = useState<string | null>(null)
  const save = useSaveProject()
  const remove = useDeleteProject()
  const set = <K extends keyof ProjectDraft>(key: K, value: ProjectDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setLink = (i: number, patch: Partial<ProjectLink>) => setLinks((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!draft.name?.trim()) {
      setError('Give the project a name.')
      return
    }
    try {
      const saved = await save.mutateAsync({
        ...draft,
        id: project?.id,
        name: draft.name.trim(),
        links: links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim(), url: normalizeUrl(l.url) })),
      })
      onSaved?.(saved)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="PROJECTS" title={project ? `Edit ${project.name}` : 'New project'} onClose={onClose}>
      <form className="app-form" onSubmit={onSubmit} noValidate>
        <label className="field">
          Name
          <input autoComplete="off" className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} maxLength={100} data-autofocus />
        </label>
        <label className="field">
          One line about it
          <input autoComplete="off" className="input" value={draft.description} onChange={(e) => set('description', e.target.value)} maxLength={300} />
        </label>
        <div className="form-row">
          <label className="field">
            Status
            <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
              {Object.entries(PROJECT_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {project?.auto_progress ? (
            <p className="field muted">
              Progress: {project.progress}%
              <span>Counted from the milestones and tasks you tick.</span>
            </p>
          ) : (
            <label className="field">
              Progress: {draft.progress ?? 0}%
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={draft.progress ?? 0}
                onChange={(e) => set('progress', Number(e.target.value))}
                className="range"
              />
            </label>
          )}
        </div>
        <label className="field">
          Tech used
          <input autoComplete="off" className="input" placeholder="React, Django, PostgreSQL" value={draft.tech} onChange={(e) => set('tech', e.target.value)} maxLength={200} />
        </label>

        <fieldset className="choice">
          <legend>Links (GitHub, live site, docs…)</legend>
          {links.map((link, i) => (
            <div key={i} className="link-row">
              <input autoComplete="off"
                className="input"
                aria-label={`Link ${i + 1} name`}
                placeholder="Name, e.g. GitHub"
                value={link.label}
                onChange={(e) => setLink(i, { label: e.target.value })}
              />
              <input autoComplete="off"
                className="input"
                aria-label={`Link ${i + 1} address`}
                placeholder="github.com/you/project"
                inputMode="url"
                value={link.url}
                onChange={(e) => setLink(i, { url: e.target.value })}
              />
              {link.url.trim() ? (
                <ConfirmButton
                  className="icon-btn"
                  ariaLabel={`Remove link ${i + 1}`}
                  question="Delete this link?"
                  onConfirm={() => setLinks((all) => all.filter((_, j) => j !== i))}
                >
                  <Icon name="close" size={14} />
                </ConfirmButton>
              ) : (
                <button type="button" className="icon-btn" aria-label={`Remove link ${i + 1}`} onClick={() => setLinks((all) => all.filter((_, j) => j !== i))}>
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="link-btn" onClick={() => setLinks((all) => [...all, { label: '', url: '' }])}>
            + Add a link
          </button>
        </fieldset>

        <label className="field">
          Notes
          <textarea autoComplete="off" className="input" rows={4} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="app-form__actions">
          <button type="submit" className="btn btn--primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : project ? 'Save changes' : 'Add project'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {project && (
            <ConfirmButton
              className="btn app-form__delete"
              question="Delete this project? Its tasks stay."
              onConfirm={() =>
                remove.mutate(project.id, {
                  onSuccess: () => {
                    onClose()
                    onDeleted?.()
                  },
                  onError: (e) => setError(errorMessage(e)),
                })
              }
            >
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </SidePanel>
  )
}
