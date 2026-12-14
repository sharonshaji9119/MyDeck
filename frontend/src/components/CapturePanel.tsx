import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ClipboardEvent, DragEvent, FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { KIND_LABELS, useCreateInboxItem } from '../api/inbox'
import { MAX_UPLOAD_MB, fileSize } from '../api/learning'
import type { InboxKind } from '../api/inbox'
import type { Prefill } from '../capture/CaptureProvider'
import { looksLikeUrl, normalizeUrl } from '../lib/format'
import { Icon } from './Icon'
import { SidePanel } from './SidePanel'
import './CapturePanel.css'

const KINDS: InboxKind[] = ['note', 'link', 'idea', 'task']

type Picked = { blob: Blob; name: string; voice: boolean }

function tooBig(blob: Blob) {
  return blob.size > MAX_UPLOAD_MB * 1024 * 1024
}

/** Record a voice note with the microphone (MediaRecorder). */
function useRecorder(onDone: (blob: Blob) => void, onError: (msg: string) => void) {
  const recorder = useRef<MediaRecorder | null>(null)
  const [seconds, setSeconds] = useState<number | null>(null)

  useEffect(() => {
    if (seconds === null) return
    const timer = window.setTimeout(() => setSeconds((s) => (s === null ? null : s + 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  async function start() {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('This browser can’t record voice notes.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: Blob[] = []
      const rec = new MediaRecorder(stream)
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        onDone(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }))
      }
      rec.start()
      recorder.current = rec
      setSeconds(0)
    } catch {
      onError('MyDeck needs permission to use the microphone.')
    }
  }

  function stop() {
    recorder.current?.stop()
    recorder.current = null
    setSeconds(null)
  }

  return { recording: seconds !== null, seconds: seconds ?? 0, start, stop }
}

type Props = { initialKind: InboxKind; prefill?: Prefill; onClose: () => void; onSaved: () => void }

/** "Drop it here." Save anything to the Inbox without sorting it first. */
export function CapturePanel({ initialKind, prefill, onClose, onSaved }: Props) {
  // Apps often share "Some title https://…": pull the address out of the text.
  const inText = prefill?.text?.match(/https?:\/\/\S+/)?.[0]
  const sharedUrl = prefill?.url || inText || (prefill?.text && looksLikeUrl(prefill.text.trim()) ? prefill.text.trim() : '')
  const [kind, setKind] = useState<InboxKind>(sharedUrl ? 'link' : initialKind)
  const [text, setText] = useState(() => {
    const rest = (prefill?.text ?? '').replace(sharedUrl, '').trim()
    return sharedUrl ? rest : (prefill?.text ?? '')
  })
  const [url, setUrl] = useState(sharedUrl ? normalizeUrl(sharedUrl) : '')
  const [error, setError] = useState<string | null>(null)
  const create = useCreateInboxItem()
  const urlRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<Picked | null>(() =>
    prefill?.file && !tooBig(prefill.file) ? { blob: prefill.file, name: prefill.file.name || 'shared-file', voice: false } : null,
  )
  const [dragging, setDragging] = useState(false)

  function pick(blob: Blob, name: string, voice = false) {
    setError(null)
    if (tooBig(blob)) {
      setError(`That file is too big. The limit is ${MAX_UPLOAD_MB} MB.`)
      return
    }
    setPicked({ blob, name, voice })
  }

  const recorder = useRecorder(
    (blob) => pick(blob, `voice-note-${new Date().toISOString().slice(0, 16).replace(':', '')}.webm`, true),
    setError,
  )

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) pick(file, file.name)
  }

  function onBrowse(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) pick(file, file.name)
    event.target.value = ''
  }

  // Picking "Link" moves the cursor straight into the address box.
  function pickKind(k: InboxKind) {
    setKind(k)
    if (k === 'link') requestAnimationFrame(() => urlRef.current?.focus())
  }

  // Pasting just a web address into an empty note turns it into a Link.
  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const image = Array.from(event.clipboardData.files ?? []).find((f) => f.type.startsWith('image/'))
    if (image) {
      event.preventDefault()
      pick(image, image.name && image.name !== 'image.png' ? image.name : `screenshot-${Date.now()}.png`)
      return
    }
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
    if (picked) {
      try {
        await create.mutateAsync({ kind: picked.voice ? 'voice' : 'file', text: text.trim(), upload: picked.blob, uploadName: picked.name })
        onSaved()
      } catch (err) {
        setError(errorMessage(err))
      }
      return
    }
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
          <textarea autoComplete="off"
            className="input capture__text"
            rows={kind === 'link' ? 3 : 6}
            placeholder="Type a thought, paste a link, anything…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
          />
        </label>

        {picked ? (
          <div className="capture__file">
            <Icon name={picked.voice ? 'mic' : 'upload'} size={18} />
            <span className="capture__file-name">{picked.name}</span>
            <span className="muted">{fileSize(picked.blob.size)}</span>
            <button type="button" className="icon-btn icon-btn--small" aria-label="Remove the file" onClick={() => setPicked(null)}>
              <Icon name="close" size={13} />
            </button>
          </div>
        ) : (
          <div
            className={`capture__drop${dragging ? ' is-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <Icon name="upload" size={22} />
            <span>Drop files or screenshots here, or paste a screenshot into the note</span>
            <button type="button" className="link-btn" onClick={() => fileRef.current?.click()}>
              or browse your files
            </button>
            <input ref={fileRef} type="file" hidden onChange={onBrowse} aria-label="Choose a file" />
            <span className="label">Up to {MAX_UPLOAD_MB} MB</span>
          </div>
        )}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="capture__actions">
          <button
            type="button"
            className={`icon-btn capture__mic${recorder.recording ? ' is-on' : ''}`}
            aria-label={recorder.recording ? 'Stop recording' : 'Record a voice note'}
            aria-pressed={recorder.recording}
            onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}
          >
            <Icon name={recorder.recording ? 'stop' : 'mic'} size={18} />
          </button>
          {recorder.recording ? (
            <span className="capture__rec" role="status">
              Recording… {Math.floor(recorder.seconds / 60)}:{String(recorder.seconds % 60).padStart(2, '0')}
            </span>
          ) : (
            <button type="submit" className="btn btn--primary capture__save" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Save to Inbox'}
            </button>
          )}
        </div>
        <span className="label capture__hint">Goes to your Inbox. Sort it whenever you like. Shortcut: Alt+N.</span>
      </form>
    </SidePanel>
  )
}
