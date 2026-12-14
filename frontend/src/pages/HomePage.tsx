import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../api/client'
import { useHome } from '../api/home'
import type { HomeDay } from '../api/home'
import { KIND_LABELS } from '../api/inbox'
import { useCapture } from '../capture/CaptureProvider'
import { AppCard } from '../components/AppCard'
import { Icon } from '../components/Icon'
import { useCountUp } from '../hooks/useCountUp'
import { greeting, hostOf, timeAgo } from '../lib/format'
import './pages.css'
import './step2.css'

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
  const totals = week.map((d) => d.captured + d.opens)
  const max = Math.max(1, ...totals)
  const label = week.map((d, i) => `${DAY(d.date)} ${totals[i]}`).join(', ')
  return (
    <div className="week" role="img" aria-label={`Things captured and apps opened per day: ${label}`}>
      {week.map((d, i) => {
        const isToday = d.date === today
        return (
          <div key={d.date} className={`week__day${isToday ? ' is-today' : ''}`} title={`${d.captured} captured, ${d.opens} opened`}>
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
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const data = home.data
  const stats: Stat[] = [
    { label: 'To sort', value: data?.inbox_new ?? 0, sub: 'waiting in your Inbox', to: '/inbox' },
    { label: 'Captured this week', value: data?.captured_this_week ?? 0, sub: 'notes, links, ideas and tasks', to: '/inbox' },
    { label: 'Apps saved', value: data?.apps_saved ?? 0, sub: 'websites and software', to: '/apps' },
    { label: 'App opens this week', value: data?.app_opens_this_week ?? 0, sub: 'clicked from MyDeck', to: '/apps' },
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
          <span className="tile__soon">Arrives in step 3</span>
        </div>
        <p className="muted block__note">Your projects, their status and progress will show here.</p>
      </section>

      <div className="row">
        <section className="card block row__wide in" aria-labelledby="inbox-h" style={{ '--delay': '0.36s' } as CSSProperties}>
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
          <p className="muted block__note block__note--soon">Today’s tasks join this page in step 3.</p>
        </section>

        <section className="card block row__narrow in" aria-labelledby="week-h" style={{ '--delay': '0.42s' } as CSSProperties}>
          <div className="block__head">
            <h2 id="week-h" className="block__title">
              This week
            </h2>
          </div>
          <p className="muted block__note">Things captured and apps opened per day</p>
          {data && <WeekChart week={data.week} />}
        </section>
      </div>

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
    </>
  )
}
