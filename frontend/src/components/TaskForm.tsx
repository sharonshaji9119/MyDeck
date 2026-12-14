import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { PRIORITY, REPEAT, TASK_STATUS, useDeleteTask, useProjects, useSaveTask } from '../api/work'
import type { Priority, Repeat, Task, TaskDraft, TaskStatus } from '../api/work'
import { ConfirmButton } from './ConfirmButton'
import { SidePanel } from './SidePanel'

type Props = {
  task?: Task
  /** Starting values for a new task (e.g. the column or project it was added from). */
  defaults?: TaskDraft
  onClose: () => void
}

/** "2026-12-14T09:30" (for <input type="datetime-local">) from an ISO time, in local time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Add or edit a task. */
export function TaskForm({ task, defaults = {}, onClose }: Props) {
  const [draft, setDraft] = useState<TaskDraft>(() => ({
    title: task?.title ?? defaults.title ?? '',
    notes: task?.notes ?? defaults.notes ?? '',
    status: task?.status ?? defaults.status ?? 'todo',
    priority: task?.priority ?? defaults.priority ?? 'medium',
    project: task ? task.project : (defaults.project ?? null),
    due_date: task?.due_date ?? defaults.due_date ?? null,
    due_time: task?.due_time?.slice(0, 5) ?? null,
    repeat: task?.repeat ?? '',
    remind_at: task?.remind_at ?? null,
  }))
  const [error, setError] = useState<string | null>(null)
  const projects = useProjects()
  const save = useSaveTask()
  const remove = useDeleteTask()
  const set = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!draft.title?.trim()) {
      setError('Give the task a name.')
      return
    }
    if (draft.repeat && !draft.due_date) {
      setError('A repeating task needs a due date.')
      return
    }
    try {
      await save.mutateAsync({ ...draft, id: task?.id, title: draft.title.trim(), due_time: draft.due_date ? draft.due_time || null : null })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="TASKS" title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form className="app-form" onSubmit={onSubmit} noValidate>
        <label className="field">
          What needs doing?
          <input autoComplete="off" className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} maxLength={200} data-autofocus />
        </label>

        <div className="form-row">
          <label className="field">
            Column
            <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
              {Object.entries(TASK_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Priority
            <select className="input" value={draft.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
              {Object.entries(PRIORITY).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          Project
          <select
            className="input"
            value={draft.project ?? ''}
            onChange={(e) => set('project', e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">No project</option>
            {projects.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="form-row">
          <label className="field">
            Due date
            <input className="input" type="date" value={draft.due_date ?? ''} onChange={(e) => set('due_date', e.target.value || null)} />
          </label>
          <label className="field">
            Time (optional)
            <input
              className="input"
              type="time"
              value={draft.due_time ?? ''}
              disabled={!draft.due_date}
              onChange={(e) => set('due_time', e.target.value || null)}
            />
          </label>
        </div>

        <label className="field">
          Repeats
          <select className="input" value={draft.repeat} onChange={(e) => set('repeat', e.target.value as Repeat)}>
            {Object.entries(REPEAT).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <span className="field__hint">When you finish a repeating task, the next one appears by itself.</span>
        </label>

        <label className="field">
          Remind me
          <input
            className="input"
            type="datetime-local"
            value={toLocalInput(draft.remind_at ?? null)}
            onChange={(e) => set('remind_at', e.target.value ? new Date(e.target.value).toISOString() : null)}
          />
          <span className="field__hint">Shows a notification at this time while MyDeck is open (or on your phone app).</span>
        </label>

        <label className="field">
          Notes
          <textarea autoComplete="off" className="input" rows={4} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="app-form__actions">
          <button type="submit" className="btn btn--primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : task ? 'Save changes' : 'Add task'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {task && (
            <ConfirmButton
              className="btn app-form__delete"
              question="Delete this task?"
              onConfirm={() => remove.mutate(task.id, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}
            >
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </SidePanel>
  )
}
