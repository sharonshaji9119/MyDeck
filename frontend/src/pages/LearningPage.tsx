import { useDeferredValue, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { LEARNING_KINDS, fileSize, useDeleteLearning, useDeleteTag, useDeleteTopic, useDueCards, useLearning, useSaveTopic, useTags, useTopics } from '../api/learning'
import type { LearningItem, LearningKind, Topic } from '../api/learning'
import { ConfirmButton } from '../components/ConfirmButton'
import { Flashcards } from '../components/Flashcards'
import { Icon } from '../components/Icon'
import { LearningForm } from '../components/LearningForm'
import { hostOf, timeAgo } from '../lib/format'
import './pages.css'
import './step2.css'
import './work.css'
import './learning.css'
import { DeleteButton } from '../components/DeleteButton'

type TopicPick = number | 'none' | undefined

function TopicNameForm({ topic, onDone }: { topic?: Topic; onDone: (saved?: Topic) => void }) {
  const [name, setName] = useState(topic?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveTopic()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the topic a name.')
      return
    }
    try {
      onDone(await save.mutateAsync({ id: topic?.id, name: name.trim() }))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="folder-form" onSubmit={onSubmit} noValidate>
      <label className="sr-only" htmlFor="topic-name">
        Topic name
      </label>
      <input autoComplete="off"
        id="topic-name"
        className="input"
        placeholder="Topic, e.g. Django"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        autoFocus
      />
      <button type="submit" className="btn btn--primary" disabled={save.isPending}>
        {topic ? 'Rename' : 'Add topic'}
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

function ItemCard({ item, index, onEdit, onTag }: { item: LearningItem; index: number; onEdit: () => void; onTag: (tag: string) => void }) {
  const remove = useDeleteLearning()
  const isImage = item.file_type.startsWith('image/')
  const picture = isImage ? item.file_url : item.preview_image
  return (
    <li className="learn-card lift in" style={{ '--delay': `${Math.min(index, 8) * 0.04}s` } as CSSProperties}>
      {picture &&
        (item.url && !isImage ? (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="learn-card__pic" tabIndex={-1} aria-hidden="true">
            <img src={picture} alt="" loading="lazy" referrerPolicy="no-referrer" />
            {item.kind === 'video' && (
              <span className="learn-card__play">
                <Icon name="play" size={18} />
              </span>
            )}
          </a>
        ) : (
          <a href={picture} target="_blank" rel="noopener noreferrer" className="learn-card__pic">
            <img src={picture} alt={item.title} loading="lazy" />
          </a>
        ))}
      <div className="learn-card__top">
        <span className={`kind kind--learn-${item.kind}`}>{LEARNING_KINDS[item.kind]}</span>
        {item.topic_name && <span className="muted learn-card__topic">{item.topic_name}</span>}
        {item.flashcard && (
          <span className="learn-card__box" title="Flashcard box: higher means you know it better">
            <Icon name="star" size={12} /> {item.box}
          </span>
        )}
        <button type="button" className="icon-btn icon-btn--small learn-card__edit" aria-label={`Edit “${item.title}”`} onClick={onEdit}>
          <Icon name="edit" size={14} />
        </button>
        <DeleteButton
          name={item.title}
          question={item.file_url ? `Delete “${item.title}” and its file?` : `Delete “${item.title}”?`}
          remove={() => remove.mutateAsync(item.id)}
        />
      </div>
      <h3 className="learn-card__title">
        {item.url ? (
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            {item.title}
          </a>
        ) : (
          item.title
        )}
      </h3>
      {item.url && <span className="label">{hostOf(item.url)}</span>}
      {item.kind === 'code' && item.body ? (
        <pre className="learn-card__code">
          {item.language && <span className="label">{item.language}</span>}
          <code>{item.body}</code>
        </pre>
      ) : item.body ? (
        <p className="learn-card__body">{item.body}</p>
      ) : item.preview_description ? (
        <p className="learn-card__body muted">{item.preview_description}</p>
      ) : null}
      {item.file_url && !isImage && (
        <a className="inbox-item__link" href={`${item.file_url}?download=1`}>
          <Icon name="download" size={14} /> {item.file_name} · {fileSize(item.file_size)}
        </a>
      )}
      <div className="learn-card__foot">
        {item.tags.map((t) => (
          <button key={t} type="button" className="tag" onClick={() => onTag(t)}>
            #{t}
          </button>
        ))}
        <span className="label learn-card__when">{timeAgo(item.created_at)}</span>
      </div>
    </li>
  )
}

export function LearningPage() {
  const [topic, setTopic] = useState<TopicPick>(undefined)
  const [kind, setKind] = useState<LearningKind | undefined>(undefined)
  const [tag, setTag] = useState<string | undefined>(undefined)
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim())
  const [editing, setEditing] = useState<{ item?: LearningItem } | null>(null)
  const [reviewing, setReviewing] = useState<LearningItem[] | null>(null)
  const [topicForm, setTopicForm] = useState<'new' | 'rename' | null>(null)
  const topics = useTopics()
  const tags = useTags()
  const due = useDueCards()
  const items = useLearning({ topic, kind, tag, q: q || undefined })
  const removeTopic = useDeleteTopic()
  const removeTag = useDeleteTag()
  const currentTag = tags.data?.find((t) => t.name === tag)
  const current = typeof topic === 'number' ? topics.data?.find((t) => t.id === topic) : undefined
  const dueCount = due.data?.length ?? 0
  const filtered = topic !== undefined || kind || tag || q

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">
            LEARNING · {dueCount} CARD{dueCount === 1 ? '' : 'S'} TO REVIEW
          </span>
          <h1 className="display">
            Learning<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Words, concepts, notes, videos, articles, screenshots, documents and code. Words and concepts become flashcards.</p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn" disabled={dueCount === 0} onClick={() => due.data && setReviewing(due.data)}>
            <Icon name="star" size={16} /> Review cards{dueCount ? ` (${dueCount})` : ''}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setEditing({})}>
            <Icon name="plus" size={16} stroke={2.2} /> Add
          </button>
        </div>
      </div>

      <div className="filters">
        <div role="group" aria-label="Topics" className="filters__row">
          <button type="button" className={`pill${topic === undefined ? ' is-on' : ''}`} aria-pressed={topic === undefined} onClick={() => setTopic(undefined)}>
            All topics
          </button>
          {topics.data?.map((t) => (
            <button key={t.id} type="button" className={`pill${topic === t.id ? ' is-on' : ''}`} aria-pressed={topic === t.id} onClick={() => setTopic(t.id)}>
              <Icon name="folder" size={15} /> {t.name} <span className="pill__count">{t.item_count}</span>
            </button>
          ))}
          <button type="button" className={`pill${topic === 'none' ? ' is-on' : ''}`} aria-pressed={topic === 'none'} onClick={() => setTopic('none')}>
            No topic
          </button>
          <button type="button" className="link-btn" onClick={() => setTopicForm('new')}>
            + New topic
          </button>
        </div>
        <div role="group" aria-label="Type" className="filters__row">
          <button type="button" className={`pill${!kind ? ' is-on' : ''}`} aria-pressed={!kind} onClick={() => setKind(undefined)}>
            Everything
          </button>
          {(Object.keys(LEARNING_KINDS) as LearningKind[]).map((k) => (
            <button key={k} type="button" className={`pill${kind === k ? ' is-on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'code' ? 'Code' : `${LEARNING_KINDS[k]}s`}
            </button>
          ))}
        </div>
        <div className="filters__row learn-search">
          <label className="sr-only" htmlFor="learn-q">
            Find in Learning
          </label>
          <input autoComplete="off" id="learn-q" className="input" type="search" placeholder="Find in Learning…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {tag && (
            <button type="button" className="pill is-on" aria-label={`Stop filtering by #${tag}`} onClick={() => setTag(undefined)}>
              #{tag} <Icon name="close" size={12} />
            </button>
          )}
          {currentTag && (
            <ConfirmButton
              className="link-btn"
              question={`Delete the tag #${currentTag.name}? Its items stay.`}
              confirmLabel="Delete tag"
              onConfirm={() => removeTag.mutate(currentTag.id, { onSuccess: () => setTag(undefined) })}
            >
              Delete tag
            </ConfirmButton>
          )}
          {!tag &&
            tags.data?.slice(0, 12).map((t) => (
              <button key={t.id} type="button" className="tag" onClick={() => setTag(t.name)}>
                #{t.name}
              </button>
            ))}
        </div>
      </div>

      {topicForm === 'new' && (
        <TopicNameForm
          onDone={(saved) => {
            setTopicForm(null)
            if (saved) setTopic(saved.id)
          }}
        />
      )}

      {current && topicForm !== 'new' && (
        <div className="folder-bar">
          {topicForm === 'rename' ? (
            <TopicNameForm topic={current} onDone={() => setTopicForm(null)} />
          ) : (
            <>
              <span className="folder-bar__name">
                <Icon name="folder" size={16} /> {current.name}
              </span>
              <button type="button" className="link-btn" onClick={() => setTopicForm('rename')}>
                Rename
              </button>
              <ConfirmButton
                className="link-btn"
                question={`Delete “${current.name}”? Its items stay, under No topic.`}
                confirmLabel="Delete topic"
                onConfirm={() => removeTopic.mutate(current.id, { onSuccess: () => setTopic(undefined) })}
              >
                Delete topic
              </ConfirmButton>
            </>
          )}
        </div>
      )}

      {items.isPending ? (
        <p className="muted">Loading…</p>
      ) : items.isError ? (
        <div className="error" role="alert">
          {errorMessage(items.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void items.refetch()}>
            Try again
          </button>
        </div>
      ) : items.data.length === 0 ? (
        <p className="empty">{filtered ? 'Nothing matches.' : 'Nothing here yet. Add a word, a video or a note with Add.'}</p>
      ) : (
        <ul className="learn-grid" aria-label="Learning items">
          {items.data.map((item, i) => (
            <ItemCard key={item.id} item={item} index={i} onEdit={() => setEditing({ item })} onTag={setTag} />
          ))}
        </ul>
      )}

      {editing && <LearningForm item={editing.item} defaultTopic={typeof topic === 'number' ? topic : null} onClose={() => setEditing(null)} />}
      {reviewing && <Flashcards cards={reviewing} onClose={() => setReviewing(null)} />}
    </>
  )
}
