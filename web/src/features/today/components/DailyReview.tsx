import { CoachWaiting } from '../../../shared/feedback/CoachWaiting'
import { useDailyReview } from '../hooks/useDailyReview'
import { VERDICTS } from '../model/dailyCheck'

/** The coach's look at today: its changes are applied only with «Applica», all together. */
export function DailyReview() {
  const { coach, advice, done, failed, applying, box, answer, ask, apply } = useDailyReview()
  return (
    <div className="stack check-review" {...box}>
      <button className="btn btn-ghost" type="button" disabled={coach.busy || applying} onClick={ask}>
        Rivedi la giornata
      </button>
      <CoachWaiting coach={coach} doing="Il coach guarda la tua giornata" />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        ref={answer}
        className={advice ? 'coach-advice' : 'sr-only'}
        aria-label="La giornata secondo il coach"
        aria-live="polite"
      >
        {advice && (
          <>
            <p>
              <strong>{VERDICTS[advice.verdict]}.</strong> {advice.answer}
            </p>
            {advice.list.length > 0 && (
              <>
                <ul>
                  {advice.list.map((c, i) => (
                    <li key={c.sessionId}>
                      {c.text}
                      {done.includes(i) && ' (fatto)'}
                    </li>
                  ))}
                </ul>
                {done.length === advice.list.length ? (
                  <p className="state state-ok" role="status">
                    Applicato.
                  </p>
                ) : (
                  <button
                    className="btn"
                    type="button"
                    disabled={applying}
                    onClick={() => void apply(advice.day, advice.list)}
                  >
                    Applica
                  </button>
                )}
              </>
            )}
            {failed.length > 0 && (
              <div className="state state-error" role="alert">
                <p>
                  Applicate {done.length} di {advice.list.length}. Tocca di nuovo «Applica» per le altre.
                </p>
                {failed.map((f) => (
                  <p key={f}>{f}</p>
                ))}
              </div>
            )}
            {advice.lost && <p className="mute">Una proposta non corrisponde più al programma: non è in elenco.</p>}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
          </>
        )}
      </section>
    </div>
  )
}
