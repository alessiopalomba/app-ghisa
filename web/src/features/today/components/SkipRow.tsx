import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { sessionName, zoned } from '../../../shared/model/week'
import type { AgendaItem } from '../../../shared/types/types'

const message = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')

/** One planned session of today, skipped only after a second tap. */
export function SkipRow({ item }: { item: AgendaItem }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [error, setError] = useState<string | null>(null)
  const box = useKeptFocus()
  const name = sessionName(item.session, item.title)
  const skip = () => {
    setStep('busy')
    setError(null)
    sendJson('PUT', zoned(`/api/week/days/${item.date}/${item.session.id}/skip`), {})
      .catch((e: unknown) => setError(`Non salvato. ${message(e)}`))
      .finally(() => setStep('idle'))
  }
  return (
    <li>
      <div className="stack check-skip" {...box}>
        {item.status === 'SKIPPED' ? (
          <p className="mute" role="status">
            {name}: saltata. Puoi annullare da «Cosa fai oggi».
          </p>
        ) : step === 'idle' ? (
          <button className="btn btn-ghost" type="button" onClick={() => setStep('confirm')}>
            Salta: {name}
          </button>
        ) : (
          <>
            <p role="status">{step === 'busy' ? 'Un attimo…' : `Salto «${name}» di oggi?`}</p>
            {step === 'confirm' && (
              <div className="form-actions">
                <button className="btn" type="button" onClick={skip}>
                  Sì, salta
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => setStep('idle')}>
                  Annulla
                </button>
              </div>
            )}
          </>
        )}
        {error && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  )
}
