import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../api/client'
import { useAnswerCard } from '../api/learning'
import type { LearningItem } from '../api/learning'
import { SidePanel } from './SidePanel'

/** Go through today's cards: see the front, flip, say if you knew it. */
export function Flashcards({ cards, onClose }: { cards: LearningItem[]; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [knewCount, setKnewCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const answer = useAnswerCard()
  const client = useQueryClient()
  const card = cards[index]
  const finished = index >= cards.length

  function close() {
    void client.invalidateQueries({ queryKey: ['learning'] })
    void client.invalidateQueries({ queryKey: ['activity'] })
    onClose()
  }

  async function reply(knew: boolean) {
    try {
      await answer.mutateAsync({ id: card.id, knew })
      if (knew) setKnewCount((n) => n + 1)
      setFlipped(false)
      setIndex((i) => i + 1)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <SidePanel label="FLASHCARDS" title={finished ? 'All done.' : `Card ${index + 1} of ${cards.length}`} onClose={close}>
      {finished ? (
        <div className="flash__done">
          <p className="display flash__score">
            {knewCount}/{cards.length}
          </p>
          <p className="muted">Cards you knew come back later; the others come back tomorrow.</p>
          <button type="button" className="btn btn--primary" onClick={close} data-autofocus>
            Close
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            className={`flash${flipped ? ' is-flipped' : ''}`}
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? 'Show the front' : 'Show the answer'}
            data-autofocus
          >
            <span className="label">{flipped ? 'ANSWER' : card.kind.toUpperCase()}</span>
            <span className="flash__text">{flipped ? card.body || '(No answer written yet)' : card.title}</span>
            {!flipped && <span className="muted flash__hint">Tap to see the answer</span>}
          </button>
          {flipped && (
            <div className="app-form__actions">
              <button type="button" className="btn" disabled={answer.isPending} onClick={() => void reply(false)}>
                Not yet
              </button>
              <button type="button" className="btn btn--primary" disabled={answer.isPending} onClick={() => void reply(true)}>
                I knew it
              </button>
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </SidePanel>
  )
}
