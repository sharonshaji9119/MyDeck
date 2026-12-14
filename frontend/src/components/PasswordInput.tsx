import { useRef, useState } from 'react'
import type { ChangeEvent, InputHTMLAttributes } from 'react'
import { Icon } from './Icon'

/**
 * A password box with an eye button that shows what you typed.
 *
 * It only ever shows what was typed or pasted here. A password the browser
 * filled in by itself stays hidden, so someone else at your screen can't use
 * the eye to read your saved password.
 */
export function PasswordInput({ onChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const typed = useRef('')

  function changed(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value
    const kind = (event.nativeEvent as InputEvent).inputType
    const byPerson = !!kind && kind !== 'insertReplacementText'
    // Trust it only if it was built up by hand from the start.
    if (byPerson && (value.length <= 1 || String(props.value ?? '') === typed.current)) typed.current = value
    if (!byPerson) setShown(false)
    if (value === '') typed.current = ''
    setBlocked(false)
    onChange?.(event)
  }

  function toggle() {
    const value = box.current?.value ?? ''
    if (!shown && value !== '' && value !== typed.current) {
      setBlocked(true)
      return
    }
    setShown((s) => !s)
  }

  return (
    <>
      <span className="pw">
        <input {...props} ref={box} onChange={changed} className="input pw__input" type={shown ? 'text' : 'password'} />
        <button
          type="button"
          className="pw__eye"
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          title={shown ? 'Hide password' : 'Show password'}
          onClick={toggle}
        >
          <Icon name={shown ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </span>
      {blocked && (
        <span className="muted auth__hint" role="status">
          Your browser filled this in, so MyDeck keeps it hidden. Clear the box and type it to see it.
        </span>
      )}
    </>
  )
}
