import { Flag, Trash2 } from 'lucide-react'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { type Finished, type LiveWorkout, missingWeights } from '../../../shared/model/workout'
import { saveActive } from '../../../shared/offline/workoutStore'
import { RestTimer } from './RestTimer'

export function LiveWorkoutFinishBar({
  workout,
  done,
  total,
  wrong,
  question,
  onKeep,
  onFinish,
  onLeave,
}: {
  workout: LiveWorkout
  done: number
  total: number
  wrong: boolean
  question: string
  onKeep: (workout: LiveWorkout) => void
  onFinish: () => void
  onLeave: (finished?: Finished) => void
}) {
  const missing = missingWeights(workout)
  const finishButton =
    done > 0 && (done < total || missing.length > 0) && !wrong ? (
      <ConfirmAction
        label="Termina allenamento"
        icon={Flag}
        confirm="Sì, termina"
        safe
        action={onFinish}
        question={question}
      />
    ) : (
      <button className="btn" type="button" disabled={done === 0 || wrong} onClick={onFinish}>
        <Flag size={16} aria-hidden="true" />
        Termina allenamento
      </button>
    )
  return (
    <>
      <div className="save-bar live-bar" data-fixed={done > 0 || workout.restUntil != null || undefined}>
        {workout.restUntil != null && (
          <RestTimer until={workout.restUntil} onChange={(restUntil) => onKeep({ ...workout, restUntil })} />
        )}
        {wrong && <p className="state state-error">Correggi i valori segnalati prima di terminare.</p>}
        {finishButton}
      </div>
      <ConfirmAction
        label="Scarta allenamento"
        icon={Trash2}
        confirm="Sì, scartalo"
        revealConfirm
        question="Butto via questo allenamento. Non si può recuperare."
        action={() => {
          saveActive(null)
          onLeave()
        }}
      />
    </>
  )
}
