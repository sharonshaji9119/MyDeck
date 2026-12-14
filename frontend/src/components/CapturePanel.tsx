import { useRef, useState } from 'react'
import type { ClipboardEvent, FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { KIND_LABELS, useCreateInboxItem } from '../api/inbox'
import type { InboxKind } from '../api/inbox'
import { looksLikeUrl, normalizeUrl } from '../lib/format'
import { Icon } from './Icon'
import { SidePanel } from './SidePanel'
import './CapturePanel.css'

const KINDS: InboxKind[] = ['note', 'link', 'idea', 'task']

type Props = { initialKind: InboxKind; onClose: () => void; onSaved: () => void }

/** "Drop it here." Save anything to the Inbox without sorting it first. */
export function CapturePanel({ initialKind, onClose, onSaved }: Props) {
  const [kind, setKind] = useState<InboxKind>(initialKind)
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const create = useCreateInboxItem()
  const urlRef = useRef<HTMLInputElement>(null)

  // Picking "Link" moves the cursor straight into the address box.
  function pickKind(k: InboxKind) {
    setKind(k)
    if (k === 'link') requestAnimationFrame(() => urlRef.current?.focus())
  }

  // Pasting just a web address into an empty note turns it into a Link.
  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData('text')
    if (kind !== 'link' && !text.trim() && looksLikeUrl(pasted)) {
      event.preventDefault()
      setKind('link')
      setUrl(pasted.trim())
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    let saveKind = kind
    let saveUrl = url.trim()
    let saveText = text.trim()
    if (saveKind !== 'link' && !saveUrl && looksLikeUrl(saveText)) {
      saveKind = 'link'
      saveUrl = saveText
      saveText = ''
    }
    if (saveKind === 'link' && !saveUrl) {
      setError('Add the link’s address.')
      return
    }
    if (!saveText && !saveUrl) {
      setError('Write something first.')
      return
    }
    try {
      await create.mutateAsync({
        kind: saveKind,
        text: saveText,
        url: saveKind === 'link' ? normalizeUrl(saveUrl) : '',
      })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="QUICK CAPTURE" title="Drop it here." onClose={onClose}>
      <form className="capture" onSubmit={onSubmit} noValidate>
        <div role="group" aria-label="What are you saving?" className="capture__kinds">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              className={`pill${kind === k ? ' is-on' : ''}`}
              onClick={() => pickKind(k)}
            >
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>

        {kind === 'link' && (
          <label className="field">
            Link address
            <input
              className="input"
              inputMode="url"
              autoComplete="off"
              placeholder="youtube.com/watch?v=…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              ref={urlRef}
              data-autofocus
            />
          </label>
        )}

        <label className="field">
          {kind === 'link' ? 'Note (optional)' : 'Your note'}
          <textarea
            className="input capture__text"
            rows={kind === 'link' ? 3 : 6}
            placeholder="Type a thought, paste a link, anything…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
          />
        </label>

        <div className="capture__later">
          <Icon name="upload" size={22} />
          <span>Files, screenshots and voice notes arrive in step 4.</span>
        </div>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={create.isPending}>
          {create.isPending ? 'Saving…' : 'Save to Inbox'}
        </button>
        <span className="label capture__hint">Goes to your Inbox. Sort it whenever you like. Shortcut: Alt+N.</span>
      </form>
    </SidePanel>
  )
}
