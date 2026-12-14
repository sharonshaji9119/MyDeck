import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../api/client'
import { PROJECT_STATUS, useProjects, useDeleteProject } from '../api/work'
import type { Project, ProjectStatus } from '../api/work'
import { Icon } from '../components/Icon'
import { ProjectForm } from '../components/ProjectForm'
import { initials, timeAgo } from '../lib/format'
import './pages.css'
import './step2.css'
import './work.css'
import { DeleteButton } from '../components/DeleteButton'

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="progress">
      <div className="progress__track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress__fill" style={{ width: `${value}%` }} />
      </div>
      <span className="progress__num">{value}%</span>
    </div>
  )
}

export function StatusChip({ status }: { status: ProjectStatus }) {
  return <span className={`status status--${status}`}>{PROJECT_STATUS[status]}</span>
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const remove = useDeleteProject()
  const doneMilestones = project.milestones.filter((m) => m.done).length
  return (
    <li className="project-card lift in" style={{ '--delay': `${Math.min(index, 8) * 0.05}s` } as CSSProperties}>
      <div className="project-card__head">
        <span className="project-card__badge" aria-hidden="true">
          {initials(project.name)}
        </span>
        <div className="project-card__names">
          <Link to={`/projects/${project.id}`} className="project-card__name">
            {project.name}
          </Link>
          {project.description && <span className="muted project-card__desc">{project.description}</span>}
        </div>
        <span className="arrow project-card__arrow" aria-hidden="true">
          <Icon name="arrowUpRight" size={14} stroke={2} />
        </span>
      </div>
      <div className="project-card__meta">
        <StatusChip status={project.status} />
        {project.tech && <span className="muted project-card__tech">{project.tech}</span>}
      </div>
      <ProgressBar value={project.progress} label={`${project.name} progress`} />
      <div className="project-card__foot">
        <span>
          {project.open_tasks} open task{project.open_tasks === 1 ? '' : 's'}
        </span>
        {project.milestones.length > 0 && (
          <span>
            {doneMilestones}/{project.milestones.length} milestones
          </span>
        )}
        <span className="label">{timeAgo(project.updated_at)}</span>
        <DeleteButton
          className="project-card__delete"
          name={project.name}
          question={`Delete “${project.name}”? Its tasks stay.`}
          remove={() => remove.mutateAsync(project.id)}
        />
      </div>
    </li>
  )
}

export function ProjectsPage() {
  const [status, setStatus] = useState<ProjectStatus | undefined>(undefined)
  const [adding, setAdding] = useState(false)
  const projects = useProjects(status)
  const active = useProjects('active')

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">PROJECTS · {active.data?.length ?? 0} IN PROGRESS</span>
          <h1 className="display">
            Projects<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Each project’s status, progress, tech, links and milestones.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} stroke={2.2} /> New project
        </button>
      </div>

      <div role="group" aria-label="Status" className="filters__row in">
        <button type="button" className={`pill${!status ? ' is-on' : ''}`} aria-pressed={!status} onClick={() => setStatus(undefined)}>
          All
        </button>
        {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => (
          <button key={s} type="button" className={`pill${status === s ? ' is-on' : ''}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {PROJECT_STATUS[s]}
          </button>
        ))}
      </div>

      {projects.isPending ? (
        <p className="muted">Loading your projects…</p>
      ) : projects.isError ? (
        <div className="error" role="alert">
          {errorMessage(projects.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void projects.refetch()}>
            Try again
          </button>
        </div>
      ) : projects.data.length === 0 ? (
        <p className="empty">{status ? 'No projects with this status.' : 'No projects yet. Add the first one with New project.'}</p>
      ) : (
        <ul className="project-grid" aria-label="Projects">
          {projects.data.map((p, i) => (
            <ProjectCard key={p.id} project={p} index={i} />
          ))}
        </ul>
      )}

      {adding && <ProjectForm onClose={() => setAdding(false)} />}
    </>
  )
}
