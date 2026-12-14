import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { checkResetKey, firstErrorMessage, requestPasswordReset, resetPassword } from '../api/allauth'
import { useAuth } from '../auth/AuthProvider'
import { PasswordInput } from '../components/PasswordInput'
import '../components/AuthCard.css'

function Frame({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="glow-blob auth__blob" aria-hidden="true" />
      <section className="auth__card card in" aria-labelledby="auth-title">
        <span className="label label--accent">{kicker}</span>
        <h2 id="auth-title" className="auth__title">
          {title}
        </h2>
        {children}
        <p className="muted auth__switch">
          Remembered it? <Link className="accent" to="/login">Log in</Link>
        </p>
      </section>
    </div>
  )
}

/** Step 1: type your email, get a link. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(firstErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame kicker="FORGOT PASSWORD" title="Reset your password">
      {sent ? (
        <p role="status">
          If <strong>{email.trim()}</strong> has a MyDeck account, a link to choose a new password is on its way. Check your email (and the spam
          folder).
        </p>
      ) : (
        <form className="auth__form" onSubmit={onSubmit}>
          <p className="muted auth__hint">Type the email you use for MyDeck. We'll send you a link to choose a new password.</p>
          <label className="field">
            Email
            <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </Frame>
  )
}

/** Step 2: the link from the email lands here. Choose a new password. */
export function ChooseNewPasswordPage() {
  const { key = '' } = useParams()
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [valid, setValid] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pwId = useId()
  const againId = useId()

  useEffect(() => {
    let live = true
    void checkResetKey(key).then((ok) => live && setValid(ok))
    return () => {
      live = false
    }
  }, [key])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (password !== again) {
      setError("The two passwords don't match.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      await resetPassword(key, password)
      await refresh()
      navigate('/overview', { replace: true })
    } catch (err) {
      setError(firstErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame kicker="NEW PASSWORD" title="Choose a new password">
      {valid === null && <p className="muted">Checking your link…</p>}
      {valid === false && (
        <p className="error" role="alert">
          This link has expired or was already used. <Link className="accent" to="/account/password/reset">Get a new link</Link>.
        </p>
      )}
      {valid && (
        <form className="auth__form" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor={pwId}>New password</label>
            <PasswordInput id={pwId} autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={againId}>Type it again</label>
            <PasswordInput id={againId} autoComplete="new-password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} />
          </div>
          <span className="muted auth__hint">At least 8 characters. Not a common password.</span>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'Saving…' : 'Save new password'}
          </button>
        </form>
      )}
    </Frame>
  )
}
