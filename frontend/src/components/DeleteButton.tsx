import { useState } from 'react'
import { errorMessage } from '../api/client'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'

type Props = {
  /** The thing's name, for screen readers: "Delete “name”". */
  name: string
  /** What is asked before anything is deleted. */
  question: string
  remove: () => Promise<unknown>
  className?: string
}

/** A small bin button. It always asks first, and says so if deleting fails. */
export function DeleteButton({ name, question, remove, className }: Props) {
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <ConfirmButton
        className={`icon-btn icon-btn--small${className ? ` ${className}` : ''}`}
        ariaLabel={`Delete “${name}”`}
        question={question}
        onConfirm={() => {
          setError(null)
          remove().catch((err) => setError(errorMessage(err)))
        }}
      >
        <Icon name="trash" size={14} />
      </ConfirmButton>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </>
  )
}
