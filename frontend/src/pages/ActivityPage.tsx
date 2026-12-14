import { useState } from 'react'
import type { CSSProperties } from 'react'
import { activityCsvUrl, minutesLabel, useActivity } from '../api/activity'
import type { Activity, KpiKey, Range } from '../api/activity'
import { errorMessage } from '../api/client'
import { Icon } from '../components/Icon'
import { initials } from '../lib/format'
import './pages.css'
import './step2.css'
import './work.css'
import './activity.css'

const RANGES: { value: Range; label: string; words: string }[] = [
  { value: 7, label: '7D', words: '7 days' },
  { value: 30, label: '30D', words: '30 days' },
  { value: 90, label: '90D', words: '90 days' },
]

const KPIS: { key: KpiKey; label: string; show: (n: number) => string }[] = [
  { key: 'tasks_completed', label: 'Tasks completed', show: String },
  { key: 'focus_minutes', label: 'Focus time', show: minutesLabel },
  { key: 'learning_added', label: 'Learning items added', show: String },
  { key: 'apps_opened', label: 'Apps opened', show: String },
]

function delta(value: number, previous: number, show: (n: number) => string) {
  if (value === previous) return { arrow: 'flat', text: 'Same as the period before' }
  const diff = value - previous
  const word = diff > 0 ? 'more' : 'less'
  return { arrow: diff > 0 ? 'up' : 'down', text: `${show(Math.abs(diff))} ${word} than the period before` }
}

/** A small area chart of one number per day. */
function Spark({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values)
  const step = values.length > 1 ? 300 / (values.length - 1) : 300
  const pts = values.map((v, i) => [i * step, 66 - (v / max) * 58] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L300 72 L0 72 Z`
  return (
    <svg className="spark" viewBox="0 0 300 72" preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={area} className="spark__area" />
      <path d={line} className="spark__line" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Kpis({ data, words }: { data: Activity; words: string }) {
  return (
    <div className="kpis">
      {KPIS.map((k, i) => {
        const { value, previous } = data.kpis[k.key]
        const d = delta(value, previous, k.show)
        const series = data.daily.map((day) => day[k.key])
        return (
          <div key={k.key} className="kpi lift in" style={{ '--delay': `${0.06 + i * 0.06}s` } as CSSProperties}>
            <span className="kpi__label">{k.label}</span>
            <span className="kpi__value display">{k.show(value)}</span>
            <span className={`kpi__delta kpi__delta--${d.arrow}`}>
              <Icon name={d.arrow === 'down' ? 'arrowDown' : d.arrow === 'up' ? 'arrowUpRight' : 'minus'} size={13} stroke={2.2} />
              {d.text}
            </span>
            <Spark values={series} label={`${k.label} per day, last ${words}: ${series.join(', ')}`} />
          </div>
        )
      })}
    </div>
  )
}

export function ActivityPage() {
  const [range, setRange] = useState<Range>(7)
  const activity = useActivity(range)
  const words = RANGES.find((r) => r.value === range)!.words
  const data = activity.data
  const maxMinutes = Math.max(1, ...(data?.time_by_project.map((p) => p.minutes) ?? []))

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">ACTIVITY · LAST {words.toUpperCase()}</span>
          <h1 className="display">
            Activity<span className="accent">.</span>
          </h1>
          <p className="muted page-head__lead">How your days are going, and where your time goes.</p>
        </div>
        <div className="page-head__actions">
          <div role="group" aria-label="Time range" className="seg">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                className={`seg__btn seg__btn--mono${range === r.value ? ' is-on' : ''}`}
                aria-pressed={range === r.value}
                aria-label={`Last ${r.words}`}
                onClick={() => setRange(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <a className="btn" href={activityCsvUrl(range)} download>
            <Icon name="download" size={16} /> Export CSV
          </a>
        </div>
      </div>

      {activity.isPending ? (
        <p className="muted">Loading your activity…</p>
      ) : activity.isError ? (
        <div className="error" role="alert">
          {errorMessage(activity.error)}{' '}
          <button type="button" className="link-btn" onClick={() => void activity.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        data && (
          <>
            <Kpis data={data} words={words} />

            <div className="row">
              <section className="card block row__wide in" aria-labelledby="time-h" style={{ '--delay': '0.34s' } as CSSProperties}>
                <h2 id="time-h" className="block__title">
                  Time by project
                </h2>
                <p className="muted block__note">Hours from the project timer, last {words}</p>
                {data.time_by_project.length === 0 ? (
                  <p className="muted">No timed work yet. Open a project and press Start timer.</p>
                ) : (
                  <ul className="hbars">
                    {data.time_by_project.map((p) => (
                      <li key={p.id} className="hbars__row">
                        <span className="hbars__name">{p.name}</span>
                        <span className="hbars__track" aria-hidden="true">
                          <span className="hbars__fill bar" style={{ width: `${(p.minutes / maxMinutes) * 100}%` }} />
                        </span>
                        <span className="hbars__num">{minutesLabel(p.minutes)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card block row__narrow in" aria-labelledby="apps-h" style={{ '--delay': '0.4s' } as CSSProperties}>
                <h2 id="apps-h" className="block__title">
                  Most-opened apps
                </h2>
                <p className="muted block__note">Opened from MyDeck, last {words}</p>
                {data.top_apps.length === 0 ? (
                  <p className="muted">No apps opened from MyDeck yet.</p>
                ) : (
                  <ol className="rank">
                    {data.top_apps.map((a, i) => (
                      <li key={a.id} className="rank__row">
                        <span className="rank__n">{i + 1}</span>
                        <span className="rank__badge" aria-hidden="true">
                          {initials(a.name)}
                        </span>
                        <span className="rank__name">{a.name}</span>
                        <span className="rank__num">{a.opens}×</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <section className="card block streak in" aria-labelledby="streak-h" style={{ '--delay': '0.46s' } as CSSProperties}>
              <span className="streak__num display">{data.streak.current}</span>
              <div>
                <h2 id="streak-h" className="block__title">
                  Day learning streak
                </h2>
                <p className="muted block__note">
                  Days in a row you added something to Learning or reviewed flashcards. Best this year: {data.streak.best}.
                </p>
              </div>
            </section>
          </>
        )
      )}
    </>
  )
}
