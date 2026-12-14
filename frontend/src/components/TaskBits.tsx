import type { CSSProperties, DragEvent } from 'react'
import { PRIORITY, TASK_ORDER, TASK_STATUS, useDeleteTask, useSaveTask } from '../api/work'
import type { Task } from '../api/work'
import { dueLabel, isPast } from '../lib/format'
import { DeleteButton } from './DeleteButton'
import { Icon } from './Icon'

/** The "Due" line: date, time, overdue warning and repeat mark. */
export function DueLine({ task }: { task: Task }) {
  const late = task.status !== 'done' && isPast(task.due_date)
  return (
    <span className={`due${late ? ' due--late' : ''}`}>
      <Icon name="clock" size={13} stroke={2} />
      {late ? `Late · ${dueLabel(task.due_date)}` : dueLabel(task.due_date, task.due_time)}
      {task.repeat && (
        <span className="due__repeat">
          <Icon name="repeat" size={13} stroke={2} /> Repeats
        </span>
      )}
    </span>
  )
}

/** A round tick box that marks a task done (or not done). */
export function DoneBox({ task }: { task: Task }) {
  const save = useSaveTask()
  const done = task.status === 'done'
  return (
    <button
      type="button"
      className={`tick${done ? ' is-on' : ''}`}
      aria-pressed={done}
      aria-label={done ? `Mark “${task.title}” not done` : `Mark “${task.title}” done`}
      disabled={save.isPending}
      onClick={() => save.mutate({ id: task.id, status: done ? 'todo' : 'done' })}
    >
      {done && <Icon name="check" size={14} stroke={3} />}
    </button>
  )
}

/** The bin on a task, wherever it is listed. */
export function DeleteTask({ task }: { task: Task }) {
  const remove = useDeleteTask()
  return <DeleteButton name={task.title} question={`Delete “${task.title}”?`} remove={() => remove.mutateAsync(task.id)} />
}

/** One card on the board. Drag it, or use its arrow to move it one column on. */
export function TaskCard({ task, index, onOpen }: { task: Task; index: number; onOpen: (t: Task) => void }) {
  const save = useSaveTask()
  const next = TASK_ORDER[TASK_ORDER.indexOf(task.status) + 1]
  const done = task.status === 'done'

  function onDragStart(event: DragEvent) {
    event.dataTransfer.setData('text/x-mydeck-task', String(task.id))
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <article
      className={`task-card lift in${done ? ' is-done' : ''}`}
      style={{ '--delay': `${Math.min(index, 8) * 0.04}s` } as CSSProperties}
      draggable
      onDragStart={onDragStart}
    >
      <div className="task-card__top">
        {task.project_name && <span className="kind">{task.project_name}</span>}
        <span className={`prio prio--${task.priority}`}>
          <Icon name="flag" size={12} stroke={2} />
          {PRIORITY[task.priority]}
        </span>
        {next && (
          <button
            type="button"
            className="icon-btn task-card__move"
            aria-label={`Move “${task.title}” to ${TASK_STATUS[next]}`}
            disabled={save.isPending}
            onClick={() => save.mutate({ id: task.id, status: next })}
          >
            <Icon name="arrowRight" size={14} stroke={2} />
          </button>
        )}
      </div>
      <button type="button" className="task-card__title" onClick={() => onOpen(task)}>
        {task.title}
      </button>
      <div className="task-card__foot">
        <DueLine task={task} />
        <DeleteTask task={task} />
      </div>
    </article>
  )
}
