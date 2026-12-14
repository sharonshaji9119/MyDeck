import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../api/client'
import { useHome } from '../api/home'
import type { HomeDay } from '../api/home'
import { KIND_LABELS } from '../api/inbox'
import { useCapture } from '../capture/CaptureProvider'
import { AppCard } from '../components/AppCard'
import { DoneBox, DueLine } from '../components/TaskBits'
import { TaskForm } from '../components/TaskForm'
import { Icon } from '../components/Icon'
import { useCountUp } from '../hooks/useCountUp'
import { greeting, hostOf, initials, timeAgo } from '../lib/format'
import { ProgressBar, StatusChip } from './ProjectsPage'
import type { Task } from '../api/work'
import './pages.css'
import './step2.css'
import './work.css'

type Stat = { label: string; value: number; sub: string; to: string }

function StatCard({ stat, index }: { stat: Stat; index: number }) {
  const value = useCountUp(stat.value)
  return (
    <Link
      to={stat.to}
      className={`stat lift in${index === 0 ? ' stat--hero' : ''}`}
      style={{ '--delay': `${0.06 + index * 0.06}s` } as CSSProperties}
    >
      <span className="stat__head">
        <span className="stat__label">{stat.label}</span>
        <span className="stat__arrow arrow" aria-hidden="true">
          <Icon name="arrowUpRight" size={14} stroke={2} />
        </span>
      </span>
      <span className="stat__value">{value}</span>
      <span className="stat__sub">{stat.sub}</span>
    </Link>
  )
}

const DAY = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })

function WeekChart({ week }: { week: HomeDay[] }) {
  const today = new Date().toLocaleDateString('en-CA')
  const totals = week.map((d) => d.done)
  const max = Math.max(1, ...totals)
  const label = week.map((d, i) => `${DAY(d.date)} ${totals[i]}`).join(', ')
  return (
    <div className="week" role="img" aria-label={`Tasks done per day: ${label}`}>
      {week.map((d, i) => {
        const isToday = d.date === today
        return (
          <div key={d.date} className={`week__day${isToday ? ' is-today' : ''}`} title={`${d.done} done, ${d.captured} captured, ${d.opens} apps opened`}>
            <span className="week__value">{totals[i]}</span>
            <span className="week__bar" style={{ height: `${Math.max(4, (totals[i] / max) * 100)}%` }} />
            <span className="week__name">{DAY(d.date)}</span>
          </div>
        )
      })}
    </div>
  )
}

export function HomePage() {
  const capture = useCapture()
  const home = useHome()
  const [editing, setEditing] = useState<{ task?: Task } | null>(null)
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const data = home.data
  const stats: Stat[] = [
    { label: 'Due today', value: data?.tasks_due_today ?? 0, sub: 'tasks, including late ones', to: '/tasks' },
    { label: 'Active projects', value: data?.active_projects ?? 0, sub: 'in progress right now', to: '/projects' },
    { label: 'Done this week', value: data?.tasks_done_this_week ?? 0, sub: 'tasks finished since Monday', to: '/tasks' },
    { label: 'To sort', value: data?.inbox_new ?? 0, sub: 'waiting in your Inbox', to: '/inbox' },
  ]

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">HOME · YOUR WORKING DASHBOARD</span>
          <h1 className="display">
            Good <span className="accent">{greeting()}.</span>
          </h1>
          <p className="muted page-head__lead">Everything you’re working on, in one calm place.</p>
        </div>
        <div className="page-head__actions">
          <span className="date-chip">
            <Icon name="calendar" size={17} /> {today}
          </span>
          <button type="button" className="btn btn--primary" onClick={() => capture.open()}>
            <Icon name="plus" size={16} stroke={2.2} /> Capture
          </button>
        </div>
      </div>

      {home.isError && (
        <div className="error" role="alert">
          {errorMessage(home.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void home.refetch()}>
            Try again
          </button>
        </div>
      )}

      <div className="stats" aria-busy={home.isPending}>
        {stats.map((s, i) => (
          <StatCard key={s.label} stat={s} index={i} />
        ))}
      </div>

      <section className="card block in" aria-labelledby="proj-h" style={{ '--delay': '0.3s' } as CSSProperties}>
        <div className="block__head">
          <h2 id="proj-h" className="block__title">
            Active projects
          </h2>
          <span className="muted block__note">Sorted by last update</span>
          <Link to="/projects" className="block__link">
            All projects →
          </Link>
        </div>
        {data && data.projects.length === 0 ? (
          <p className="muted block__note">
            No projects yet. <Link to="/projects">Add your first project</Link>.
          </p>
        ) : (
          <ul className="mini-list home-projects">
            {data?.projects.map((p) => (
              <li key={p.id} className="mini-list__row home-projects__row">
                <span className="project-card__badge" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <Link to={`/projects/${p.id}`} className="mini-list__text home-projects__name">
                  {p.name}
                  {p.description && <span className="muted home-projects__desc">{p.description}</span>}
                </Link>
                <StatusChip status={p.status} />
                <div className="home-projects__progress">
                  <ProgressBar value={p.progress} label={`${p.name} progress`} />
                </div>
                <span className="muted home-projects__tech">{p.tech}</span>
                <span className="label">{timeAgo(p.updated_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="row">
        <section className="card block row__wide in" aria-labelledby="tasks-h" style={{ '--delay': '0.36s' } as CSSProperties}>
          <div className="block__head">
            <h2 id="tasks-h" className="block__title">
              Today’s tasks
            </h2>
            <Link to="/tasks" className="block__link">
              Open board →
            </Link>
          </div>
          {data && data.today_tasks.length === 0 ? (
            <p className="muted block__note">Nothing due today. Enjoy it, or plan something on the Tasks page.</p>
          ) : (
            <ul className="mini-list">
              {data?.today_tasks.map((t) => (
                <li key={t.id} className={`mini-list__row${t.status === 'done' ? ' is-done' : ''}`}>
                  <DoneBox task={t} />
                  <button type="button" className="mini-list__text task-row__title" onClick={() => setEditing({ task: t })}>
                    {t.title}
                  </button>
                  {t.project_name && <span className="kind">{t.project_name}</span>}
                  <DueLine task={t} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card block row__narrow in" aria-labelledby="week-h" style={{ '--delay': '0.42s' } as CSSProperties}>
          <div className="block__head">
            <h2 id="week-h" className="block__title">
              This week
            </h2>
            <Link to="/activity" className="block__link">
              Activity →
            </Link>
          </div>
          <p className="muted block__note">Tasks done per day</p>
          {data && <WeekChart week={data.week} />}
        </section>
      </div>

      <section className="card block in" aria-labelledby="inbox-h" style={{ '--delay': '0.45s' } as CSSProperties}>
        <div className="block__head">
          <h2 id="inbox-h" className="block__title">
            Recent in Inbox
          </h2>
          <Link to="/inbox" className="block__link">
            Open Inbox →
          </Link>
        </div>
        {data && data.recent_inbox.length === 0 ? (
          <p className="muted block__note">Nothing to sort. Capture a thought and it lands here.</p>
        ) : (
          <ul className="mini-list">
            {data?.recent_inbox.map((item) => (
              <li key={item.id} className="mini-list__row">
                <span className={`kind kind--${item.kind}`}>{KIND_LABELS[item.kind]}</span>
                <span className="mini-list__text">{item.title || (item.kind === 'link' ? hostOf(item.url) : item.text)}</span>
                <span className="label">{timeAgo(item.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="in" aria-labelledby="apps-h" style={{ '--delay': '0.48s' } as CSSProperties}>
        <div className="block__head">
          <h2 id="apps-h" className="block__title">
            Pinned apps
          </h2>
          <span className="label">MOST USED FIRST</span>
          <Link to="/apps" className="block__link">
            All apps →
          </Link>
        </div>
        {data && data.pinned_apps.length === 0 ? (
          <p className="empty">
            No pinned apps yet. Tap the star on an app in <Link to="/apps">Apps &amp; sites</Link> to pin it here.
          </p>
        ) : (
          <ul className="app-grid app-grid--compact" aria-label="Pinned apps">
            {data?.pinned_apps.map((app, i) => (
              <AppCard key={app.id} app={app} index={i} compact />
            ))}
          </ul>
        )}
      </section>

      {editing && <TaskForm task={editing.task} onClose={() => setEditing(null)} />}
    </>
  )
}
