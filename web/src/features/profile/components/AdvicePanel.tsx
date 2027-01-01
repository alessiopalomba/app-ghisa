import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { formatDate } from '../../../shared/format/format'
import { CAN_RESUME } from '../../../shared/format/labels'
import type { Injury, InjuryAdvice, InjuryInput } from '../../../shared/types/types'
import { CoachIcon } from '../../../shared/ui/icons'

/** The injury as the form sends it, with the estimate replaced: used to save Claude's estimate. */
export function withClaudeEstimate(injury: Injury, days: number): InjuryInput {
  return {
    bodyArea: injury.bodyArea,
    kind: injury.kind,
    description: injury.description,
    currentCondition: injury.currentCondition,
    status: injury.status,
    muscleGroups: injury.muscleGroups,
    startedOn: injury.startedOn,
    estimatedRecoveryDays: days,
    estimateSource: 'CLAUDE',
  }
}

function List({ title, items }: { title: string; items: string[] }) {
  return items.length === 0 ? null : (
    <>
      <h4>{title}</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  )
}

/** Asks Claude for a general estimate and a way back to training, and shows it with the "not a doctor" warning. */
export function AdvicePanel({ injury, onSaved }: { injury: Injury; onSaved: () => void }) {
  const [advice, setAdvice] = useState<InjuryAdvice | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const doctorEstimate = injury.estimateSource === 'DOCTOR' && injury.estimatedRecoveryDays != null

  const coach = useCoach()

  const ask = () =>
    coach.ask(() => sendJson<InjuryAdvice>('POST', `/api/injuries/${injury.id}/advice`, {}).then(setAdvice))

  const save = (days: number) => {
    setBusy(true)
    sendJson('PUT', `/api/injuries/${injury.id}`, withClaudeEstimate(injury, days))
      .then(() => {
        setAdvice(null)
        onSaved()
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }

  return (
    <div className="advice">
      {!advice && (
        <button className="btn btn-ghost" type="button" disabled={coach.busy} onClick={ask}>
          <CoachIcon size={16} aria-hidden="true" />
          Chiedi al coach: stima e come riprendere
        </button>
      )}
      <CoachWaiting coach={coach} doing="Il coach sta valutando l’infortunio…" />
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      {advice && (
        <div className="advice-body">
          <p className="advice-warning" role="note">
            <TriangleAlert size={18} aria-hidden="true" />
            {advice.disclaimer}
          </p>
          <h4>{CAN_RESUME[advice.canResume]}</h4>
          <p>{advice.rationale}</p>
          {advice.estimatedDays != null && (
            <p>
              <strong>Stima del coach, non medica: circa {advice.estimatedDays} giorni.</strong>{' '}
              {doctorEstimate
                ? `Resta valida quella del medico (${injury.estimatedRecoveryDays} giorni dal ${formatDate(injury.estimateSetOn!)}).`
                : 'Molto incerta: usala solo finché non hai la visita.'}
            </p>
          )}
          <List title="Come riprendere, a tappe" items={advice.returnPlan} />
          <List title="Da evitare o fare con cautela" items={advice.avoid} />
          <List title="Fermati e vai dal medico se" items={advice.warnings} />
          <div className="form-actions">
            {advice.estimatedDays != null && !doctorEstimate && (
              <button className="btn" type="button" disabled={busy} onClick={() => save(advice.estimatedDays!)}>
                Salva questa stima (non medica)
              </button>
            )}
            <button className="btn btn-ghost" type="button" onClick={() => setAdvice(null)}>
              Chiudi
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
