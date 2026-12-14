import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { errorMessage } from '../api/client'
import { useSearch } from '../api/search'
import type { SearchHit, SearchKind } from '../api/search'
import { Icon } from '../components/Icon'
import './pages.css'
import './step2.css'
import './activity.css'

/** Wraps the searched words in <mark>. */
function highlight(text: string, q: string): ReactNode {
  const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length || !text) return text
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'))
  return parts.map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))
}

function Hit({ hit, kind, q }: { hit: SearchHit; kind: SearchKind; q: string }) {
  const outside = (kind === 'app' || kind === 'learning' || kind === 'inbox') && hit.url
  return (
    <li className="search-hit">
      <div className="search-hit__top">
        {outside ? (
          <a className="search-hit__title" href={hit.url} target="_blank" rel="noopener noreferrer">
            {highlight(hit.title, q)} <Icon name="arrowUpRight" size={12} />
          </a>
        ) : (
          <Link className={`search-hit__title${hit.done ? ' is-done' : ''}`} to={hit.to}>
            {highlight(hit.title, q)}
          </Link>
        )}
        {hit.meta && <span className="kind">{hit.meta}</span>}
        {hit.tags?.map((t) => (
          <span key={t} className="muted">
            #{t}
          </span>
        ))}
        {hit.in_file && <span className="label">FOUND INSIDE THE FILE</span>}
        {hit.file_url && (
          <a className="link-btn" href={hit.file_url} target="_blank" rel="noopener noreferrer">
            Open file
          </a>
        )}
      </div>
      {hit.snippet && <p className="search-hit__snippet">{highlight(hit.snippet, q)}</p>}
    </li>
  )
}

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [text, setText] = useState(q)
  const result = useSearch(q)

  // The top bar search changes ?q= while this page is open.
  useEffect(() => setText(q), [q])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const next = text.trim()
    setParams(next ? { q: next } : {})
  }

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">SEARCH{result.data && q ? ` · ${result.data.total} FOUND` : ''}</span>
          <h1 className="display">
            Search<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Titles, notes, tags and the text inside your PDFs and documents.</p>
        </div>
      </div>

      <form role="search" className="search-box in" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="search-page-q">
          Search everything
        </label>
        <input autoComplete="off" id="search-page-q" className="input" type="search" placeholder="Try “django”, “invoice” or a word from a PDF" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        <button type="submit" className="btn btn--primary">
          <Icon name="search" size={16} /> Search
        </button>
      </form>

      {!q ? (
        <p className="empty">Type a word and press Enter. Every word you type must appear.</p>
      ) : result.isPending ? (
        <p className="muted">Searching…</p>
      ) : result.isError ? (
        <div className="error" role="alert">
          {errorMessage(result.error)}
        </div>
      ) : result.data.total === 0 ? (
        <p className="empty">Nothing found for “{q}”. Try fewer or shorter words.</p>
      ) : (
        <div className="search-groups">
          {result.data.groups.map((g) => (
            <section key={g.kind} className="card block in" aria-labelledby={`sg-${g.kind}`}>
              <h2 id={`sg-${g.kind}`} className="block__title">
                {g.label} <span className="muted">{g.items.length}</span>
              </h2>
              <ul className="search-hits">
                {g.items.map((hit) => (
                  <Hit key={hit.id} hit={hit} kind={g.kind} q={q} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
