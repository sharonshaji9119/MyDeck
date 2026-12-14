import { useState } from 'react'
import type { CSSProperties } from 'react'
import { errorMessage } from '../api/client'
import { KIND_LABELS, useDeleteInboxItem, useInbox, useUpdateInboxItem } from '../api/inbox'
import type { InboxItem, InboxKind, InboxStatus } from '../api/inbox'
import { fileSize } from '../api/learning'
import { useSaveTask } from '../api/work'
import { useCapture } from '../capture/CaptureProvider'
import { ConfirmButton } from '../components/ConfirmButton'
import { Icon } from '../components/Icon'
import { hostOf, timeAgo } from '../lib/format'
import './pages.css'
import './step2.css'

type StatusFilter = InboxStatus | 'all'

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'new', label: 'To sort' },
  { id: 'sorted', label: 'Sorted' },
  { id: 'archived', label: 'Archived' },
  { id: 'all', label: 'All' },
]

const KINDS: InboxKind[] = ['note', 'link', 'idea', 'task', 'file', 'voice']

const EMPTY: Record<StatusFilter, string> = {
  new: 'Nothing to sort. Capture a thought with the + Capture button (or Alt+N).',
  sorted: 'Nothing sorted yet. Items you mark as sorted show up here.',
  archived: 'Nothing archived.',
  all: 'Your Inbox is empty. Capture a thought with the + Capture button (or Alt+N).',
}

/** A picture shows as a picture, a voice note as a player, anything else as a link. */
function InboxFile({ item }: { item: InboxItem }) {
  const url = item.file_url!
  if (item.file_type.startsWith('image/')) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="inbox-item__image">
        <img src={url} alt={item.file_name} loading="lazy" />
      </a>
    )
  }
  if (item.file_type.startsWith('audio/')) {
    return <audio className="inbox-item__audio" controls preload="none" src={url} aria-label={item.file_name} />
  }
  return (
    <a className="inbox-item__link" href={`${url}?download=1`}>
      <Icon name="download" size={14} /> {item.file_name} · {fileSize(item.file_size)}
    </a>
  )
}

function InboxCard({ item, index }: { item: InboxItem; index: number }) {
  const update = useUpdateInboxItem()
  const remove = useDeleteInboxItem()
  const makeTask = useSaveTask()
  const [error, setError] = useState<string | null>(null)
  const busy = update.isPending || remove.isPending || makeTask.isPending

  async function toTask() {
    try {
      await makeTask.mutateAsync({ title: (item.title || item.text || item.url).slice(0, 200), notes: item.url })
      setStatus('sorted')
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const setStatus = (status: InboxStatus) =>
    update.mutate({ id: item.id, patch: { status } }, { onError: (e) => setError(errorMessage(e)) })

  const heading = item.title || (item.kind === 'link' ? hostOf(item.url) : item.file_url ? item.file_name : item.text)
  const body = item.title || item.kind === 'link' || item.file_url ? item.text : ''

  return (
    <li className="inbox-item card in" style={{ '--delay': `${Math.min(index, 8) * 0.04}s` } as CSSProperties}>
      <div className="inbox-item__meta">
        <span className={`kind kind--${item.kind}`}>{KIND_LABELS[item.kind]}</span>
        <span className="label">{timeAgo(item.created_at)}</span>
        {item.status !== 'new' && <span className="label">· {item.status === 'sorted' ? 'Sorted' : 'Archived'}</span>}
      </div>
      <p className="inbox-item__text">{heading}</p>
      {body && <p className="muted inbox-item__body">{body}</p>}
      {item.file_url && <InboxFile item={item} />}
      {item.kind === 'link' && (
        <a className="inbox-item__link" href={item.url} target="_blank" rel="noopener noreferrer">
          {item.url}
          <Icon name="arrowUpRight" size={14} stroke={2} />
        </a>
      )}
      <div className="inbox-item__actions">
        {item.kind === 'task' && item.status === 'new' && (
          <button type="button" className="btn" disabled={busy} onClick={() => void toTask()}>
            <Icon name="tasks" size={16} /> Make it a task
          </button>
        )}
        {item.status === 'new' ? (
          <button type="button" className="btn" disabled={busy} onClick={() => setStatus('sorted')}>
            <Icon name="check" size={16} stroke={2.2} /> Mark sorted
          </button>
        ) : (
          <button type="button" className="btn" disabled={busy} onClick={() => setStatus('new')}>
            <Icon name="undo" size={16} /> Back to To sort
          </button>
        )}
        {item.status !== 'archived' && (
          <button type="button" className="btn" disabled={busy} onClick={() => setStatus('archived')}>
            <Icon name="archive" size={16} /> Archive
          </button>
        )}
        <ConfirmButton
          className="btn"
          question="Delete for good?"
          disabled={busy}
          onConfirm={() => remove.mutate(item.id, { onError: (e) => setError(errorMessage(e)) })}
        >
          <Icon name="trash" size={16} /> Delete
        </ConfirmButton>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

export function InboxPage() {
  const capture = useCapture()
  const [status, setStatus] = useState<StatusFilter>('new')
  const [kind, setKind] = useState<InboxKind | undefined>(undefined)
  const filter = { status: status === 'all' ? undefined : status, kind }
  const inbox = useInbox(filter)
  const toSort = useInbox({ status: 'new' })
  const count = toSort.data?.length ?? 0

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">INBOX · {count} TO SORT</span>
          <h1 className="display">
            Inbox<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Drop anything here now. Sort it whenever you like.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => capture.open()}>
          <Icon name="plus" size={16} stroke={2.2} /> Capture
        </button>
      </div>

      <div className="filters">
        <div role="group" aria-label="Show" className="filters__row">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`pill${status === tab.id ? ' is-on' : ''}`}
              aria-pressed={status === tab.id}
              onClick={() => setStatus(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Kind" className="filters__row">
          <button type="button" className={`pill${!kind ? ' is-on' : ''}`} aria-pressed={!kind} onClick={() => setKind(undefined)}>
            Every kind
          </button>
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className={`pill${kind === k ? ' is-on' : ''}`}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {k === 'voice' ? 'Voice notes' : `${KIND_LABELS[k]}s`}
            </button>
          ))}
        </div>
      </div>

      {inbox.isPending ? (
        <p className="muted">Loading your Inbox…</p>
      ) : inbox.isError ? (
        <div className="error" role="alert">
          {errorMessage(inbox.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void inbox.refetch()}>
            Try again
          </button>
        </div>
      ) : inbox.data.length === 0 ? (
        <p className="empty">{kind ? `No ${KIND_LABELS[kind].toLowerCase()}s here.` : EMPTY[status]}</p>
      ) : (
        <ul className="inbox-list" aria-label="Inbox items">
          {inbox.data.map((item, i) => (
            <InboxCard key={item.id} item={item} index={i} />
          ))}
        </ul>
      )}
    </>
  )
}
