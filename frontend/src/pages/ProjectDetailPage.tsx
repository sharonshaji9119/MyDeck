import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { minutesLabel, useDeleteTimeEntry, useTimeEntries } from '../api/activity'
import { useDeleteMilestone, useDeleteProject, useProject, useSaveMilestone, useTasks } from '../api/work'
import type { Milestone, Project, Task } from '../api/work'
import { Icon } from '../components/Icon'
import { ProjectForm } from '../components/ProjectForm'
import { ProjectTimer } from '../components/ProjectTimer'
import { DeleteTask, DoneBox, DueLine } from '../components/TaskBits'
import { TaskForm } from '../components/TaskForm'
import { hostOf } from '../lib/format'
import { ProgressBar, StatusChip } from './ProjectsPage'
import './pages.css'
import './step2.css'
import './work.css'
import { ConfirmButton } from '../components/ConfirmButton'
import { DeleteButton } from '../components/DeleteButton'

function Milestones({ project }: { project: Project }) {
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveMilestone()
  const remove = useDeleteMilestone()

  async function onAdd(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    try {
      await save.mutateAsync({ project: project.id, title: title.trim(), position: project.milestones.length })
      setTitle('')
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const toggle = (m: Milestone) => save.mutate({ id: m.id, done: !m.done })

  return (
    <section className="card block" aria-labelledby="ms-h">
      <div className="block__head">
        <h2 id="ms-h" className="block__title">
          Milestones
        </h2>
        <span className="label">
          {project.milestones.filter((m) => m.done).length} / {project.milestones.length} DONE
        </span>
      </div>
      <p className="muted block__note">The big stages of the project, like “Login works”.</p>
      <ul className="mini-list">
        {project.milestones.map((m) => (
          <li key={m.id} className={`mini-list__row${m.done ? ' is-done' : ''}`}>
            <button type="button" className={`tick${m.done ? ' is-on' : ''}`} aria-pressed={m.done} aria-label={`Mark “${m.title}” ${m.done ? 'not done' : 'done'}`} onClick={() => toggle(m)}>
              {m.done && <Icon name="check" size={14} stroke={3} />}
            </button>
            <span className="mini-list__text">{m.title}</span>
            <DeleteButton name={m.title} question={`Delete the milestone “${m.title}”?`} remove={() => remove.mutateAsync(m.id)} />
          </li>
        ))}
      </ul>
      <form className="folder-form" onSubmit={onAdd}>
        <label className="sr-only" htmlFor="ms-new">
          New milestone
        </label>
        <input autoComplete="off" id="ms-new" className="input" placeholder="Add a milestone, e.g. Login works" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <button type="submit" className="btn" disabled={save.isPending}>
          Add
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

/** Time the timer has saved on this project. Each entry can be deleted. */
function TimeLog({ projectId }: { projectId: number }) {
  const entries = useTimeEntries(projectId)
  const remove = useDeleteTimeEntry()
  if (!entries.data?.length) return null
  return (
    <section className="card block" aria-labelledby="time-h">
      <div className="block__head">
        <h2 id="time-h" className="block__title">
          Time logged
        </h2>
      </div>
      <ul className="mini-list">
        {entries.data.map((e) => {
          const day = new Date(e.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
          const spent = e.ended_at ? minutesLabel(Math.round(e.seconds / 60)) : 'Running now'
          return (
            <li key={e.id} className="mini-list__row">
              <span className="mini-list__text">{day}</span>
              <span className="muted">{spent}</span>
              <DeleteButton name={`time on ${day}`} question="Delete this time entry?" remove={() => remove.mutateAsync(e.id)} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ProjectTasks({ project }: { project: Project }) {
  const tasks = useTasks({ project: project.id })
  const [editing, setEditing] = useState<{ task?: Task } | null>(null)
  return (
    <section className="card block" aria-labelledby="pt-h">
      <div className="block__head">
        <h2 id="pt-h" className="block__title">
          Tasks
        </h2>
        <button type="button" className="link-btn block__link" onClick={() => setEditing({})}>
          + Add a task
        </button>
      </div>
      <p className="muted block__note">Single jobs to do. They can have a due date and also show on the Tasks page.</p>
      {tasks.data?.length === 0 && <p className="muted block__note">No tasks yet.</p>}
      <ul className="mini-list">
        {tasks.data?.map((t) => (
          <li key={t.id} className={`mini-list__row${t.status === 'done' ? ' is-done' : ''}`}>
            <DoneBox task={t} />
            <button type="button" className="mini-list__text task-row__title" onClick={() => setEditing({ task: t })}>
              {t.title}
            </button>
            <DueLine task={t} />
            <DeleteTask task={t} />
          </li>
        ))}
      </ul>
      {editing && <TaskForm task={editing.task} defaults={{ project: project.id }} onClose={() => setEditing(null)} />}
    </section>
  )
}

export function ProjectDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const project = useProject(Number(id))
  const [editing, setEditing] = useState(false)
  const removeProject = useDeleteProject()

  if (project.isPending) return <p className="muted">Loading the project…</p>
  if (project.isError) {
    const gone = project.error instanceof ApiError && project.error.status === 404
    return (
      <div className="empty">
        {gone ? 'This project is gone. It may have been deleted.' : errorMessage(project.error)}{' '}
        <Link to="/projects">Back to Projects</Link>
      </div>
    )
  }
  const p = project.data

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <Link to="/projects" className="label label--accent back-link">
            ← ALL PROJECTS
          </Link>
          <h1 className="display">
            {p.name}
            <span className="accent">.</span>
          </h1>
          {p.description && <p className="muted page-head__lead">{p.description}</p>}
        </div>
        <div className="page-head__actions">
          <ProjectTimer projectId={p.id} projectName={p.name} />
          <button type="button" className="btn" onClick={() => setEditing(true)}>
            <Icon name="edit" size={16} /> Edit project
          </button>
          <ConfirmButton
            className="btn"
            question="Delete this project? Its milestones and tracked time go too. Its tasks stay."
            onConfirm={() => removeProject.mutate(p.id, { onSuccess: () => navigate('/projects') })}
          >
            <Icon name="trash" size={16} /> Delete
          </ConfirmButton>
        </div>
      </div>

      <section className="card block in" aria-label="Summary">
        <div className="project-summary">
          <StatusChip status={p.status} />
          {p.tech && <span className="muted">{p.tech}</span>}
          <span className="muted">
            {p.open_tasks} open of {p.total_tasks} task{p.total_tasks === 1 ? '' : 's'}
          </span>
        </div>
        <ProgressBar value={p.progress} label={`${p.name} progress`} />
        <p className="muted block__note">
          {p.auto_progress
            ? 'Counted from the milestones and tasks you tick.'
            : 'Add milestones or tasks and this fills as you tick them. Until then, set it in Edit project.'}
        </p>
        {p.links.length > 0 && (
          <ul className="link-chips" aria-label="Links">
            {p.links.map((l) => (
              <li key={l.url}>
                <a className="pill" href={l.url} target="_blank" rel="noopener noreferrer">
                  <Icon name="link" size={14} /> {l.label || hostOf(l.url)}
                </a>
              </li>
            ))}
          </ul>
        )}
        {p.notes && <p className="project-notes">{p.notes}</p>}
      </section>

      <div className="row">
        <div className="row__wide">
          <ProjectTasks project={p} />
        </div>
        <div className="row__narrow">
          <Milestones project={p} />
          <TimeLog projectId={p.id} />
        </div>
      </div>

      {editing && <ProjectForm project={p} onClose={() => setEditing(false)} onDeleted={() => navigate('/projects')} />}
    </>
  )
}
