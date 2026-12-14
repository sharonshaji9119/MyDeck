import type { CSSProperties } from 'react'
import { useDeleteApp, useOpenApp, useSaveApp } from '../api/apps'
import type { App } from '../api/apps'
import { initials } from '../lib/format'
import { DeleteButton } from './DeleteButton'
import { Icon } from './Icon'

type Props = { app: App; index: number; onEdit?: (app: App) => void; compact?: boolean }

/** One app tile. Clicking it opens the site in a new tab and counts the open. */
export function AppCard({ app, index, onEdit, compact = false }: Props) {
  const open = useOpenApp()
  const save = useSaveApp()
  const remove = useDeleteApp()
  const href = app.url || app.download_url
  const times = `Opened ${app.open_count}×`

  return (
    <li className="app-card lift in" style={{ '--delay': `${Math.min(index, 10) * 0.04}s` } as CSSProperties}>
      <span className="app-card__badge" aria-hidden="true">
        {initials(app.name)}
      </span>
      {href ? (
        <a
          className="app-card__name app-card__open"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => open.mutate(app.id)}
        >
          {app.name}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : (
        <span className="app-card__name">{app.name}</span>
      )}
      {!compact && app.usage && <span className="app-card__usage">{app.usage}</span>}
      <span className="app-card__count">{times}</span>
      {!compact && app.kind === 'software' && app.download_url && app.url && (
        <a className="app-card__download" href={app.download_url} target="_blank" rel="noopener noreferrer">
          <Icon name="download" size={14} /> Download
        </a>
      )}
      <span className="app-card__arrow arrow" aria-hidden="true">
        <Icon name="arrowUpRight" size={13} stroke={2} />
      </span>
      {!compact && (
        <div className="app-card__tools">
          <button
            type="button"
            className={`icon-btn app-card__pin${app.pinned ? ' is-on' : ''}`}
            aria-pressed={app.pinned}
            aria-label={`Pin ${app.name} on Home`}
            title={app.pinned ? 'Pinned on Home' : 'Pin on Home'}
            onClick={() => save.mutate({ id: app.id, pinned: !app.pinned })}
          >
            <Icon name="star" size={16} />
          </button>
          {onEdit && (
            <button type="button" className="icon-btn" aria-label={`Edit ${app.name}`} onClick={() => onEdit(app)}>
              <Icon name="edit" size={16} />
            </button>
          )}
          <DeleteButton name={app.name} question={`Delete ${app.name}?`} remove={() => remove.mutateAsync(app.id)} />
        </div>
      )}
    </li>
  )
}
