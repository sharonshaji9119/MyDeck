import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { AREAS } from '../layout/nav'
import type { AreaId } from '../layout/nav'
import './pages.css'

/** Placeholder for an area that a later build step brings. */
export function ComingSoonPage({ area: id }: { area: AreaId }) {
  const area = AREAS[id]
  return (
    <section className="soon card in" aria-labelledby="soon-title">
      <span className="soon__icon">
        <Icon name={area.icon} size={26} />
      </span>
      <span className="label label--accent">Build step {area.step}</span>
      <h1 id="soon-title" className="display soon__title">
        {area.label} <span className="accent">is on its way.</span>
      </h1>
      <p className="muted soon__text">{area.blurb}</p>
      <p className="muted soon__text">This page arrives in step {area.step} of the build.</p>
      <Link to="/overview" className="btn">
        Back to Overview
      </Link>
    </section>
  )
}
