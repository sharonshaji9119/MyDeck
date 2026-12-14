import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { firstErrorMessage, getConfig, login, redirectToProvider, signup } from '../api/allauth'
import type { AuthConfig } from '../api/allauth'
import { safeNext, useAuth } from '../auth/AuthProvider'
import { BrandIcon } from './Icon'
import { PasswordInput } from './PasswordInput'
import './AuthCard.css'

type Mode = 'login' | 'signup'

const COPY = {
  login: { kicker: 'WELCOME BACK', title: 'Log in to', submit: 'Log in', busy: 'Logging in…' },
  signup: { kicker: 'NEW HERE', title: 'Create your', submit: 'Create account', busy: 'Creating…' },
} as const

/** The login and sign-up screen (one component, two modes). */
export function AuthCard({ mode }: { mode: Mode }) {
  const { status, refresh } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [config, setConfig] = useState<AuthConfig | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(params.get('error') ? 'That login did not work. Please try again.' : null)
  const [busy, setBusy] = useState(false)
  const copy = COPY[mode]
  const pwId = useId()

  useEffect(() => {
    getConfig()
      .then(setConfig)
      .catch(() => setConfig({ providers: [], signupOpen: true }))
  }, [])

  if (status === 'authenticated') return <Navigate to={next} replace />

  const closed = mode === 'signup' && config !== null && !config.signupOpen

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await (mode === 'login' ? login(email.trim(), password) : signup(email.trim(), password))
      await refresh()
      navigate(next, { replace: true })
    } catch (err) {
      setError(firstErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="glow-blob auth__blob" aria-hidden="true" />
      <section className="auth__intro in">
        <div className="auth__brand">
          <span className="auth__mark" aria-hidden="true">M</span>
          <span>MyDeck</span>
        </div>
        <h1 className="display">
          Your whole workspace,
          <br />
          <span className="accent">one login.</span>
        </h1>
        <p className="muted auth__lead">Projects, tasks, learning, apps and quick notes. On your laptop and your phone.</p>
      </section>

      <section className="auth__card card in" style={{ ['--delay' as string]: '0.12s' }} aria-labelledby="auth-title">
        <span className="label label--accent">{copy.kicker}</span>
        <h2 id="auth-title" className="auth__title">
          {copy.title} <span className="accent">MyDeck</span>
        </h2>

        {closed ? (
          <p className="error" role="alert">
            Sign-up is closed right now. If you already have an account, <Link to="/login" className="accent">log in</Link>.
          </p>
        ) : (
          <>
            {config && config.providers.length > 0 && (
              <div className="auth__providers">
                {config.providers.map((p) => (
                  <button key={p.id} type="button" className="btn btn--block" onClick={() => void redirectToProvider(p.id, next)}>
                    <BrandIcon provider={p.id} />
                    Continue with {p.id === 'github' ? 'GitHub' : 'Google'}
                  </button>
                ))}
                <div className="auth__or" aria-hidden="true">
                  <span>or with email</span>
                </div>
              </div>
            )}

            <form className="auth__form" onSubmit={onSubmit} noValidate={false}>
              <label className="field">
                Email
                <input
                  className="input"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <div className="field">
                <span className="field__row">
                  <label htmlFor={pwId}>Password</label>
                  {mode === 'login' && (
                    <Link to="/account/password/reset" className="accent auth__forgot">
                      Forgot password?
                    </Link>
                  )}
                </span>
                <PasswordInput
                  id={pwId}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'signup' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {mode === 'signup' && <span className="muted auth__hint">At least 8 characters. Not a common password.</span>}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
                {busy ? copy.busy : copy.submit}
              </button>
            </form>
          </>
        )}

        <p className="muted auth__switch">
          {mode === 'login' ? (
            <>
              New to MyDeck? <Link className="accent" to={`/signup${params.toString() ? `?${params}` : ''}`}>Create an account</Link>
            </>
          ) : (
            <>
              Already have an account? <Link className="accent" to={`/login${params.toString() ? `?${params}` : ''}`}>Log in</Link>
              <br />
              Forgot your password? <Link className="accent" to="/account/password/reset">Reset it</Link>
            </>
          )}
        </p>
      </section>
    </div>
  )
}
