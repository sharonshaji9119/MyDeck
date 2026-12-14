import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthProvider'
import { CaptureProvider, useCapture } from '../capture/CaptureProvider'
import { useLook } from '../auth/useLook'
import { Icon } from '../components/Icon'
import { isNativeApp } from '../native'
import { useOnline } from '../pwa'
import { useReminders } from '../reminders'
import { AREAS, BUILT_STEP, MENU, areaForPath } from './nav'
import './AppShell.css'

/** Sidebar + top bar around every page you see after logging in. */
export function AppShell() {
  return (
    <CaptureProvider>
      <Shell />
    </CaptureProvider>
  )
}

function Shell() {
  const capture = useCapture()
  const { user, signOut } = useAuth()
  const { theme, toggleTheme } = useLook()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const area = areaForPath(location.pathname)
  const online = useOnline()
  const reminders = useReminders()
  const [params, setParams] = useSearchParams()

  // The app's "Capture" shortcut (long-press the icon) opens ?capture=1.
  useEffect(() => {
    if (params.get('capture') !== '1') return
    capture.open()
    const next = new URLSearchParams(params)
    next.delete('capture')
    setParams(next, { replace: true })
  }, [params, setParams, capture])
  const name = user?.display_name || user?.email || 'You'

  // Ctrl+K (or Cmd+K) jumps to the search box from anywhere.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        document.getElementById('global-search')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close the phone menu whenever the page changes.
  useEffect(() => setMenuOpen(false), [location.pathname])

  function onSearch(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  // RequireAuth sends you to the login page once the session is gone.
  const onLogout = () => void signOut()

  return (
    <div className="shell">
      <aside className={`shell__side${menuOpen ? ' is-open' : ''}`}>
        <div className="shell__brand">
          <span className="shell__mark" aria-hidden="true">M</span>
          <span>MyDeck</span>
          <button type="button" className="icon-btn shell__close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <Icon name="close" />
          </button>
        </div>

        <nav aria-label="Main" className="shell__nav">
          <span className="label shell__group">Menu</span>
          {MENU.map((id) => {
            const a = AREAS[id]
            return (
              <NavLink key={id} to={a.path} className="shell__link">
                <Icon name={a.icon} />
                <span>{a.label}</span>
                {a.step > BUILT_STEP && <span className="shell__step" title={`Arrives in build step ${a.step}`}>S{a.step}</span>}
              </NavLink>
            )
          })}

          <span className="label shell__group">General</span>
          <NavLink to="/settings" className="shell__link">
            <Icon name="settings" />
            <span>Settings</span>
          </NavLink>
          <button type="button" className="shell__link" onClick={onLogout}>
            <Icon name="logout" />
            <span>Log out</span>
          </button>
        </nav>

        {!isNativeApp() && (
          <div className="shell__promo">
            <span className="shell__ring shell__ring--big" aria-hidden="true" />
            <span className="shell__ring" aria-hidden="true" />
            <span className="label">Android app</span>
            <strong>MyDeck on your phone</strong>
            <span>Install it and save from any app’s Share menu.</span>
            <Link to="/settings#phone" className="shell__promo-btn">
              Get the app
            </Link>
          </div>
        )}
      </aside>

      {menuOpen && <button type="button" className="shell__scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}

      <div className="shell__main">
        <div className="glow-blob shell__blob" aria-hidden="true" />
        <header className="shell__top">
          <button type="button" className="icon-btn shell__menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Icon name="menu" />
          </button>
          <span className="shell__crumb">
            MyDeck / <span>{area?.label ?? 'Page'}</span>
          </span>
          <form role="search" className="shell__search" onSubmit={onSearch}>
            <Icon name="search" size={17} />
            <label className="sr-only" htmlFor="global-search">
              Search everything
            </label>
            <input
              id="global-search"
              type="search"
              placeholder="Search everything…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <kbd className="shell__kbd" aria-hidden="true">
              Ctrl K
            </kbd>
          </form>
          <button type="button" className="btn btn--primary shell__capture" onClick={() => capture.open()} aria-label="Capture" title="Quick capture (Alt+N)">
            <Icon name="plus" size={16} stroke={2.2} />
            <span className="shell__capture-text">Capture</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <NavLink to="/settings" className="shell__me" aria-label={`Account: ${name}`}>
            <span className="shell__avatar" aria-hidden="true">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="shell__me-name">{user?.display_name || 'You'}</span>
          </NavLink>
        </header>

        {!online && (
          <div className="shell__offline" role="status">
            <Icon name="cloud" size={16} /> You’re offline. You can look at everything you opened before; changes need the internet.
          </div>
        )}

        <main className="shell__content">
          <Outlet />
        </main>

        {reminders.due.length > 0 && (
          <div className="reminder-zone" role="alert">
            {reminders.due.map((t) => (
              <div key={t.id} className="reminder">
                <Icon name="bell" size={18} />
                <span className="reminder__text">
                  <strong>Reminder</strong> {t.title}
                </span>
                <Link to="/tasks" className="link-btn" onClick={() => reminders.dismiss(t.id)}>
                  Open
                </Link>
                <button type="button" className="icon-btn icon-btn--small" aria-label={`Dismiss reminder for ${t.title}`} onClick={() => reminders.dismiss(t.id)}>
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
