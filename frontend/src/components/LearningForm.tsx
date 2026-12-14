import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { LEARNING_KINDS, MAX_UPLOAD_MB, fileSize, useDeleteLearning, useSaveLearning, useTopics } from '../api/learning'
import type { LearningDraft, LearningItem, LearningKind } from '../api/learning'
import { normalizeUrl } from '../lib/format'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'
import { SidePanel } from './SidePanel'

const BODY_LABEL: Record<LearningKind, string> = {
  word: 'Meaning',
  concept: 'Explanation',
  note: 'Notes',
  video: 'What I learned',
  article: 'What I learned',
  screenshot: 'Notes',
  document: 'Notes',
  code: 'Code',
}

const NEEDS_LINK: LearningKind[] = ['video', 'article']
const NEEDS_FILE: LearningKind[] = ['screenshot', 'document']

type Props = { item?: LearningItem; defaultTopic?: number | null; onClose: () => void }

/** Add or edit something you're learning. Words and concepts become flashcards. */
export function LearningForm({ item, defaultTopic = null, onClose }: Props) {
  const [draft, setDraft] = useState<LearningDraft>(() => ({
    kind: item?.kind ?? 'word',
    title: item?.title ?? '',
    body: item?.body ?? '',
    url: item?.url ?? '',
    language: item?.language ?? '',
    topic: item ? item.topic : defaultTopic,
    flashcard: item?.flashcard,
  }))
  const [tags, setTags] = useState(item?.tags.join(', ') ?? '')
  const [upload, setUpload] = useState<File | null>(null)
  const [removeFile, setRemoveFile] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const topics = useTopics()
  const save = useSaveLearning()
  const remove = useDeleteLearning()
  const kind = draft.kind as LearningKind
  const set = <K extends keyof LearningDraft>(key: K, value: LearningDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const flashcard = draft.flashcard ?? (kind === 'word' || kind === 'concept')
  const hasFile = !!upload || (!!item?.file_url && !removeFile)

  function onPick(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`That file is too big. The limit is ${MAX_UPLOAD_MB} MB.`)
      return
    }
    setError(null)
    setUpload(file)
    setRemoveFile(false)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!draft.title?.trim() && !upload && !draft.url?.trim()) {
      setError('Give it a title.')
      return
    }
    if (NEEDS_LINK.includes(kind) && !draft.url?.trim()) {
      setError('Add the link’s address.')
      return
    }
    if (NEEDS_FILE.includes(kind) && !hasFile) {
      setError('Add the file.')
      return
    }
    try {
      await save.mutateAsync({
        ...draft,
        id: item?.id,
        title: draft.title?.trim(),
        url: normalizeUrl(draft.url ?? ''),
        flashcard,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        upload,
        remove_file: removeFile || undefined,
      })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="LEARNING" title={item ? 'Edit item' : 'Add to Learning'} onClose={onClose}>
      <form className="app-form" onSubmit={onSubmit} noValidate>
        <div role="group" aria-label="What is it?" className="capture__kinds">
          {(Object.keys(LEARNING_KINDS) as LearningKind[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} className={`pill${kind === k ? ' is-on' : ''}`} onClick={() => set('kind', k)}>
              {LEARNING_KINDS[k]}
            </button>
          ))}
        </div>

        <label className="field">
          {kind === 'word' ? 'Word' : kind === 'concept' ? 'Concept' : 'Title'}
          <input autoComplete="off" className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} maxLength={200} data-autofocus />
        </label>

        {(NEEDS_LINK.includes(kind) || kind === 'note' || kind === 'code') && (
          <label className="field">
            {NEEDS_LINK.includes(kind) ? 'Link' : 'Link (optional)'}
            <input autoComplete="off"
              className="input"
              inputMode="url"
              placeholder={kind === 'video' ? 'youtube.com/watch?v=…' : 'realpython.com/…'}
              value={draft.url}
              onChange={(e) => set('url', e.target.value)}
            />
          </label>
        )}

        {kind === 'code' && (
          <label className="field">
            Language
            <input autoComplete="off" className="input" placeholder="Python" value={draft.language} onChange={(e) => set('language', e.target.value)} maxLength={40} />
          </label>
        )}

        <label className="field">
          {BODY_LABEL[kind]}
          <textarea autoComplete="off"
            className={`input${kind === 'code' ? ' input--code' : ''}`}
            rows={kind === 'code' ? 10 : 5}
            spellCheck={kind !== 'code'}
            value={draft.body}
            onChange={(e) => set('body', e.target.value)}
          />
        </label>

        <div className="field">
          <span>{NEEDS_FILE.includes(kind) ? 'File' : 'File (optional)'}</span>
          {hasFile ? (
            <div className="capture__file">
              <Icon name="upload" size={18} />
              <span className="capture__file-name">{upload ? upload.name : item?.file_name}</span>
              <span className="muted">{fileSize(upload ? upload.size : (item?.file_size ?? 0))}</span>
              {upload ? (
                // Picked just now and not saved yet: nothing to lose.
                <button type="button" className="icon-btn icon-btn--small" aria-label="Remove the file" onClick={() => setUpload(null)}>
                  <Icon name="close" size={13} />
                </button>
              ) : (
                <ConfirmButton
                  className="icon-btn icon-btn--small"
                  ariaLabel="Remove the file"
                  question="Delete this file? It goes when you press Save."
                  onConfirm={() => setRemoveFile(true)}
                >
                  <Icon name="trash" size={13} />
                </ConfirmButton>
              )}
            </div>
          ) : (
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={16} /> Choose a file (up to {MAX_UPLOAD_MB} MB)
            </button>
          )}
          <input ref={fileRef} type="file" hidden aria-label="Choose a file" onChange={(e) => onPick(e.target.files?.[0])} />
        </div>

        <div className="form-row">
          <label className="field">
            Topic
            <select className="input" value={draft.topic ?? ''} onChange={(e) => set('topic', e.target.value ? Number(e.target.value) : null)}>
              <option value="">No topic</option>
              {topics.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Tags
            <input autoComplete="off" className="input" placeholder="django, database" value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
        </div>

        <label className="check">
          <input type="checkbox" checked={flashcard} onChange={(e) => set('flashcard', e.target.checked)} />
          Use as a flashcard (front: title, back: {BODY_LABEL[kind].toLowerCase()})
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="app-form__actions">
          <button type="submit" className="btn btn--primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : item ? 'Save changes' : 'Add'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {item && (
            <ConfirmButton
              className="btn app-form__delete"
              question="Delete this for good?"
              onConfirm={() => remove.mutate(item.id, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}
            >
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </SidePanel>
  )
}
