import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { useHome } from '../api/home'
import { useAuth } from '../auth/AuthProvider'
import { Icon } from '../components/Icon'
import { useCountUp } from '../hooks/useCountUp'
import { AREAS, BUILT_STEP } from '../layout/nav'
import type { AreaId } from '../layout/nav'
import './pages.css'

type Tile = { id: AreaId; count: number; unit: string }

type Counts = { inbox: number; apps: number; projects: number; tasks: number; learning: number; streak: number }

const tilesFor = (counts: Counts): Tile[] => [
  { id: 'projects', count: counts.projects, unit: 'active' },
  { id: 'tasks', count: counts.tasks, unit: 'due today' },
  { id: 'learning', count: counts.learning, unit: 'items' },
  { id: 'apps', count: counts.apps, unit: 'saved' },
  { id: 'inbox', count: counts.inbox, unit: 'to sort' },
  { id: 'activity', count: counts.streak, unit: 'day streak' },
]

function todayLabel(): string {
  return new Date()
    .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
    .replace(',', ' ·')
    .toUpperCase()
}

function AreaTile({ tile, index }: { tile: Tile; index: number }) {
  const area = AREAS[tile.id]
  const value = useCountUp(tile.count)
  const hero = index === 0
  return (
    <li className="tile-wrap">
      <Link
        to={area.path}
        data-area={area.id}
        className={`tile lift in${hero ? ' tile--hero' : ''}`}
        style={{ '--delay': `${0.08 + index * 0.06}s` } as CSSProperties}
      >
        <div className="tile__head">
          <span className="tile__icon">
            <Icon name={area.icon} size={20} />
          </span>
          <span className="tile__name">{area.label}</span>
          <span className="tile__arrow arrow" aria-hidden="true">
            <Icon name="arrowUpRight" size={15} stroke={2} />
          </span>
        </div>
        <div className="tile__num">
          <span>{value}</span>
          <span className="tile__unit">{tile.unit}</span>
        </div>
        <span className="tile__line">{area.blurb}</span>
        {area.step > BUILT_STEP && <span className="tile__soon">Arrives in step {area.step}</span>}
      </Link>
    </li>
  )
}

export function OverviewPage() {
  const { user } = useAuth()
  const first = user?.display_name?.trim().split(/\s+/)[0]
  const home = useHome()
  const tiles = tilesFor({
    inbox: home.data?.inbox_new ?? 0,
    apps: home.data?.apps_saved ?? 0,
    projects: home.data?.active_projects ?? 0,
    tasks: home.data?.tasks_due_today ?? 0,
    learning: home.data?.learning_items ?? 0,
    streak: home.data?.learning_streak ?? 0,
  })
  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">{todayLabel()}</span>
          <h1 className="display">
            Welcome back{first ? `, ${first}` : ''}
            <span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Your whole workspace at a glance. Pick an area to jump in.</p>
        </div>
        <Link to="/home" className="btn btn--primary">
          Open Home <Icon name="arrowRight" size={16} stroke={2.2} />
        </Link>
      </div>

      <ul className="tiles" aria-label="Areas">
        {tiles.map((tile, i) => (
          <AreaTile key={tile.id} tile={tile} index={i} />
        ))}
      </ul>
    </>
  )
}
