import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import type { FormEvent } from 'react'
import { firstErrorMessage } from '../api/allauth'
import { updateMe } from '../api/me'
import { useAuth } from '../auth/AuthProvider'
import { useLook } from '../auth/useLook'
import { PhoneSection, RemindersSection } from '../components/DeviceSettings'
import { PALETTE_INFO } from '../theme/palettes'
import type { PaletteName, ThemeName } from '../theme/palettes'
import './pages.css'

const THEMES: { id: ThemeName; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
]

export function SettingsPage() {
  const { user, setUser, signOut } = useAuth()
  const { theme, palette, setTheme, setPalette } = useLook()
  const [name, setName] = useState(user?.display_name ?? '')
  const [nameState, setNameState] = useState<{ kind: 'idle' | 'busy' | 'done' } | { kind: 'error'; message: string }>({ kind: 'idle' })
  const { hash } = useLocation()

  // "Get the app" links to #phone.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' })
  }, [hash])

  async function saveName(event: FormEvent) {
    event.preventDefault()
    setNameState({ kind: 'busy' })
    try {
      setUser(await updateMe({ display_name: name.trim() }))
      setNameState({ kind: 'done' })
    } catch (err) {
      setNameState({ kind: 'error', message: firstErrorMessage(err) })
    }
  }

  // RequireAuth sends you to the login page once the session is gone.
  const onLogout = () => void signOut()

  return (
    <>
      <div className="page-head in">
        <div className="page-head__text">
          <span className="label label--accent">Settings</span>
          <h1 className="display">
            Make it <span className="accent">yours.</span>
          </h1>
        </div>
      </div>

      <section className="panel card in" style={{ ['--delay' as string]: '0.08s' }} aria-labelledby="look-h">
        <h2 id="look-h" className="panel__title">Look</h2>
        <p className="muted panel__text">Remembered on your account, so every device shows the same look.</p>

        <fieldset className="choice">
          <legend className="label">Theme</legend>
          <div className="choice__row">
            {THEMES.map((t) => (
              <label key={t.id} className={`chip${theme === t.id ? ' is-on' : ''}`}>
                <input type="radio" name="theme" value={t.id} checked={theme === t.id} onChange={() => setTheme(t.id)} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="choice">
          <legend className="label">Palette</legend>
          <div className="choice__row">
            {(Object.keys(PALETTE_INFO) as PaletteName[]).map((id) => (
              <label key={id} className={`swatch${palette === id ? ' is-on' : ''}`}>
                <input type="radio" name="palette" value={id} checked={palette === id} onChange={() => setPalette(id)} />
                <span className="swatch__dots" aria-hidden="true">
                  {PALETTE_INFO[id].swatch.map((c) => (
                    <span key={c} style={{ background: c }} />
                  ))}
                </span>
                <span>{PALETTE_INFO[id].label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="panel card in" style={{ ['--delay' as string]: '0.14s' }} aria-labelledby="account-h">
        <h2 id="account-h" className="panel__title">Account</h2>
        <form className="panel__form" onSubmit={saveName}>
          <label className="field">
            Display name
            <input
              className="input"
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value)
                setNameState({ kind: 'idle' })
              }}
            />
          </label>
          <button type="submit" className="btn" disabled={nameState.kind === 'busy'}>
            Save name
          </button>
          {nameState.kind === 'done' && (
            <span className="muted" role="status">
              Saved.
            </span>
          )}
          {nameState.kind === 'error' && (
            <span className="error" role="alert">
              {nameState.message}
            </span>
          )}
        </form>
        <label className="field">
          Email
          <input className="input" value={user?.email ?? ''} readOnly />
        </label>
        <div>
          <button type="button" className="btn" onClick={onLogout}>
            Log out
          </button>
        </div>
      </section>

      <PhoneSection />
      <RemindersSection />

      <section className="panel card in" style={{ ['--delay' as string]: '0.28s' }} aria-labelledby="backup-h">
        <h2 id="backup-h" className="panel__title">Backup</h2>
        <p className="muted panel__text">One-click download of all your data as one file. Arrives in step 7.</p>
      </section>
    </>
  )
}
