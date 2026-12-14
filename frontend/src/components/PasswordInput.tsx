import { useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { Icon } from './Icon'

/** A password box with an eye button that shows or hides what you typed. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <span className="pw">
      <input {...props} className="input pw__input" type={shown ? 'text' : 'password'} />
      <button
        type="button"
        className="pw__eye"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        title={shown ? 'Hide password' : 'Show password'}
        onClick={() => setShown((s) => !s)}
      >
        <Icon name={shown ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </span>
  )
}
