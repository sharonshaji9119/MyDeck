import { useMemo, useState } from 'react'
import type { DragEvent } from 'react'
import { errorMessage } from '../api/client'
import { PRIORITY, TASK_ORDER, TASK_STATUS, useSaveTask, useTasks } from '../api/work'
import type { Task, TaskDraft, TaskFilter, TaskStatus } from '../api/work'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { DeleteTask, DoneBox, DueLine, TaskCard } from '../components/TaskBits'
import { TaskForm } from '../components/TaskForm'
import { addDays, isoDate } from '../lib/format'
import './pages.css'
import './step2.css'
import './work.css'

type View = 'board' | 'list' | 'calendar'
type FilterId = 'all' | 'today' | 'high' | 'week'

const FILTERS: { id: FilterId; label: string; filter: TaskFilter }[] = [
  { id: 'all', label: 'All', filter: {} },
  { id: 'today', label: 'Today', filter: { due: 'today' } },
  { id: 'high', label: 'High priority', filter: { priority: 'high' } },
  { id: 'week', label: 'This week', filter: { due: 'week' } },
]

const COLUMN_ICON: Record<TaskStatus, IconName> = { todo: 'circle', doing: 'half', review: 'eye', done: 'done' }

function Board({ tasks, onOpen, onAdd }: { tasks: Task[]; onOpen: (t: Task) => void; onAdd: (d: TaskDraft) => void }) {
  const save = useSaveTask()
  const [over, setOver] = useState<TaskStatus | null>(null)

  function onDrop(event: DragEvent, status: TaskStatus) {
    event.preventDefault()
    setOver(null)
    const id = Number(event.dataTransfer.getData('text/x-mydeck-task'))
    const task = tasks.find((t) => t.id === id)
    if (task && task.status !== status) save.mutate({ id, status })
  }

  return (
    <div className="board">
      {TASK_ORDER.map((status) => {
        const list = tasks.filter((t) => t.status === status)
        return (
          <section
            key={status}
            className={`board__col${over === status ? ' is-over' : ''}`}
            aria-label={TASK_STATUS[status]}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(status)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => onDrop(e, status)}
          >
            <div className="board__head">
              <Icon name={COLUMN_ICON[status]} size={16} stroke={2} />
              <h2 className="board__title">{TASK_STATUS[status]}</h2>
              <span className="board__count">{list.length}</span>
              <button type="button" className="icon-btn board__add" aria-label={`Add a task to ${TASK_STATUS[status]}`} onClick={() => onAdd({ status })}>
                <Icon name="plus" size={15} stroke={2} />
              </button>
            </div>
            {list.map((t, i) => (
              <TaskCard key={t.id} task={t} index={i} onOpen={onOpen} />
            ))}
            {list.length === 0 && <div className="board__empty">Nothing here</div>}
          </section>
        )
      })}
    </div>
  )
}

function List({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  const sorted = [...tasks].sort((a, b) => {
    if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1
    return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.id - b.id
  })
  return (
    <ul className="task-list card" aria-label="Task list">
      {sorted.map((t) => (
        <li key={t.id} className={`task-row${t.status === 'done' ? ' is-done' : ''}`}>
          <DoneBox task={t} />
          <button type="button" className="task-row__title" onClick={() => onOpen(t)}>
            {t.title}
          </button>
          {t.project_name && <span className="kind">{t.project_name}</span>}
          <span className={`prio prio--${t.priority}`}>{PRIORITY[t.priority]}</span>
          <span className="task-row__col muted">{TASK_STATUS[t.status]}</span>
          <DueLine task={t} />
          <DeleteTask task={t} />
        </li>
      ))}
    </ul>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = addDays(first, -((first.getDay() + 6) % 7))
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

function Calendar({ onOpen, onAdd }: { onOpen: (t: Task) => void; onAdd: (d: TaskDraft) => void }) {
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const days = useMemo(() => monthGrid(month), [month])
  const tasks = useTasks({ from: isoDate(days[0]), to: isoDate(days[41]) })
  const today = isoDate(new Date())
  const title = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  return (
    <section className="cal card" aria-label={`Calendar, ${title}`}>
      <div className="cal__head">
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>
          <Icon name="chevronLeft" />
        </button>
        <h2 className="cal__title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shift(1)}>
          <Icon name="chevronRight" />
        </button>
      </div>
      <div className="cal__grid" role="grid">
        {WEEKDAYS.map((d) => (
          <span key={d} className="cal__weekday" role="columnheader">
            {d}
          </span>
        ))}
        {days.map((d) => {
          const iso = isoDate(d)
          const list = (tasks.data ?? []).filter((t) => t.due_date === iso)
          const other = d.getMonth() !== month.getMonth()
          return (
            <div key={iso} role="gridcell" className={`cal__day${other ? ' is-other' : ''}${iso === today ? ' is-today' : ''}`}>
              <button type="button" className="cal__num" aria-label={`Add a task on ${d.toDateString()}`} onClick={() => onAdd({ due_date: iso })}>
                {d.getDate()}
              </button>
              {list.slice(0, 3).map((t) => (
                <button key={t.id} type="button" className={`cal__task${t.status === 'done' ? ' is-done' : ''}`} onClick={() => onOpen(t)}>
                  {t.title}
                </button>
              ))}
              {list.length > 3 && <span className="cal__more">+{list.length - 3} more</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function TasksPage() {
  const [view, setView] = useState<View>('board')
  const [filterId, setFilterId] = useState<FilterId>('all')
  const [editing, setEditing] = useState<{ task?: Task; defaults?: TaskDraft } | null>(null)
  const filter = FILTERS.find((f) => f.id === filterId)!.filter
  const tasks = useTasks(filter)
  const open = useTasks({ open: true })
  const openCount = open.data?.length ?? 0
  const onOpen = (task: Task) => setEditing({ task })
  const onAdd = (defaults: TaskDraft) => setEditing({ defaults })

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">TASKS · {openCount} OPEN</span>
          <h1 className="display">
            Tasks<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">Move a card with its arrow, or drag it to another column.</p>
        </div>
        <div className="page-head__actions">
          <div role="group" aria-label="View" className="seg">
            {(['board', 'list', 'calendar'] as View[]).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} className={`seg__btn${view === v ? ' is-on' : ''}`} onClick={() => setView(v)}>
                {v === 'board' ? 'Board' : v === 'list' ? 'List' : 'Calendar'}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--primary" onClick={() => onAdd({})}>
            <Icon name="plus" size={16} stroke={2.2} /> New task
          </button>
        </div>
      </div>

      {view !== 'calendar' && (
        <div role="group" aria-label="Filter tasks" className="filters__row in">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filterId === f.id} className={`pill${filterId === f.id ? ' is-on' : ''}`} onClick={() => setFilterId(f.id)}>
              {f.label}
            </button>
          ))}
          {tasks.data && <span className="label filters__count">{tasks.data.length} shown</span>}
        </div>
      )}

      {view === 'calendar' ? (
        <Calendar onOpen={onOpen} onAdd={onAdd} />
      ) : tasks.isPending ? (
        <p className="muted">Loading your tasks…</p>
      ) : tasks.isError ? (
        <div className="error" role="alert">
          {errorMessage(tasks.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void tasks.refetch()}>
            Try again
          </button>
        </div>
      ) : view === 'board' ? (
        <Board tasks={tasks.data} onOpen={onOpen} onAdd={onAdd} />
      ) : tasks.data.length === 0 ? (
        <p className="empty">No tasks here yet. Add one with New task.</p>
      ) : (
        <List tasks={tasks.data} onOpen={onOpen} />
      )}

      {editing && <TaskForm task={editing.task} defaults={editing.defaults} onClose={() => setEditing(null)} />}
    </>
  )
}
