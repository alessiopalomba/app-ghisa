import type { ReactNode, RefObject } from 'react'
import type { ApiState } from '../../../shared/hooks/useApi'
import type { ExerciseTemplate, ProgramProposal, RoutineEdit } from '../../../shared/types/types'
import { Chips, Loaded, Panel } from '../../../shared/ui/ui'
import type { Review } from './ProgramTypes'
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
            È {review.starter ? 'un programma base a regole fisse' : 'una bozza di un assistente'}, non un consiglio
            medico: controllala, soprattutto se hai un infortunio. Nulla è salvato finché non confermi in fondo.
          </p>
          <label className="field">
            Nome del programma (diventa la cartella)
            <input
              className="input"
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
          <Chips label="Giorno" options={dayOptions} value={String(shown)} onChange={(v) => setShown(Number(v))} />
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
