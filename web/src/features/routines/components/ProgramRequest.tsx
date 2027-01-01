import type { FormEvent, RefObject } from 'react'
import { Link } from 'react-router-dom'
import { CoachWaiting, type useCoach } from '../../../shared/feedback/CoachWaiting'
import { CoachIcon } from '../../../shared/ui/icons'
import { Chips, Panel } from '../../../shared/ui/ui'
import type { Review } from './ProgramTypes'

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6]

export function ProgramRequest({
  form,
  days,
  setDays,
  goal,
  setGoal,
  request,
  setRequest,
  coach,
  review,
  ask,
}: {
  form: RefObject<HTMLFormElement | null>
  days: number
  setDays: (days: number) => void
  goal: string
  setGoal: (goal: string) => void
  request: string
  setRequest: (request: string) => void
  coach: ReturnType<typeof useCoach>
  review: Review | null
  ask: (event: FormEvent) => void
}) {
  return (
    <>
      <Panel title="Il tuo allenamento">
        <form className="form" ref={form} onSubmit={ask}>
          <div className="field">
            Quanti giorni a settimana ti alleni?
            <Chips
              label="Giorni a settimana"
              options={DAY_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))}
              value={String(days)}
              onChange={(v) => setDays(Number(v))}
            />
          </div>
          <label className="field">
            Obiettivo (facoltativo)
            <input
              className="input"
              maxLength={200}
              value={goal}
              placeholder="Per esempio: massa, ricomposizione, rientro dall'infortunio"
              onChange={(e) => setGoal(e.target.value)}
            />
          </label>
          <label className="field">
            Altre indicazioni (facoltativo)
            <textarea
              className="input"
              rows={2}
              maxLength={1000}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
            />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit" disabled={coach.busy}>
              <CoachIcon size={16} aria-hidden="true" />
              {review ? 'Chiedi un altro programma' : 'Chiedi al coach'}
            </button>
            <Link className="btn btn-ghost" to="/schede">
              Torna alle schede
            </Link>
          </div>
        </form>
      </Panel>
      <CoachWaiting
        coach={coach}
        doing="Il coach sta preparando il programma…"
        // What the form says now, not what was sent before.
        onRetry={() => form.current?.requestSubmit()}
      />
    </>
  )
}
