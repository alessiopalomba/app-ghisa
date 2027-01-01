import type { ReactNode, RefObject } from 'react'
import type { ApiState } from '../../../shared/hooks/useApi'
import type { ExerciseTemplate, ProgramProposal, RoutineEdit } from '../../../shared/types/types'
import { Chips, Loaded, Panel } from '../../../shared/ui/ui'
import { NAME_CAUSE_ID, NAME_FIELD, type Review } from './ProgramTypes'
import { RoutineEditor } from './RoutineEditor'

export function ProgramProposalEditor({
  program,
  review,
  count,
  days,
  dayOptions,
  shown,
  setShown,
  draftTop,
  templates,
  change,
  original,
  latest,
  notice,
}: {
  program: ProgramProposal
  review: Review
  count: number
  days: number
  dayOptions: { value: string; label: string }[]
  shown: number
  setShown: (day: number) => void
  draftTop: RefObject<HTMLDivElement | null>
  templates: ApiState<ExerciseTemplate[]>
  change: (patch: Partial<Review>) => void
  original: (day: number) => RoutineEdit
  latest: { current: Review | null }
  /** What to read before the proposal, brought on screen with it. */
  notice?: ReactNode
}) {
  return (
    <>
      <div className="into-view stack" ref={draftTop}>
        {notice}
        <Panel title={program.title}>
          <p>{program.rationale}</p>
          <p className="mute fineprint">
            È {review.starter ? 'un programma base a regole fisse' : 'un programma preparato dal coach'}, non un
            consiglio medico: controllalo, soprattutto se hai un infortunio. Nulla è salvato finché non confermi in
            fondo.
          </p>
          <label className="field">
            Nome del programma (diventa la cartella)
            <input
              id={NAME_FIELD}
              className="input"
              aria-invalid={review.folderTitle.trim() === '' || undefined}
              aria-describedby={review.folderTitle.trim() === '' ? NAME_CAUSE_ID : undefined}
              maxLength={100}
              value={review.folderTitle}
              onChange={(e) => change({ folderTitle: e.target.value })}
            />
          </label>
          {count !== days && (
            <p className="state" role="status">
              Il coach ha proposto {count} giorni invece di {days}.
            </p>
          )}
          <div className="field day-pick">
            Giorno
            <Chips label="Giorno" options={dayOptions} value={String(shown)} onChange={(v) => setShown(Number(v))} />
          </div>
        </Panel>
      </div>
      <Loaded state={templates}>
        {(list) =>
          program.days.map((day, i) => (
            <div key={review.routineIds[i]} className="stack" hidden={shown !== i}>
              {day.unmatched.length > 0 && (
                <p className="state" role="status">
                  Esercizi nominati dal coach che non trovo e ho lasciato fuori: {day.unmatched.join(', ')}.
                </p>
              )}
              <RoutineEditor
                mode="create"
                templates={list}
                hideActions
                onSaved={() => undefined}
                onChange={(draft) => change({ drafts: { ...latest.current?.drafts, [i]: draft } })}
                original={original(i)}
                resume={review.drafts[i]}
              />
            </div>
          ))
        }
      </Loaded>
    </>
  )
}
