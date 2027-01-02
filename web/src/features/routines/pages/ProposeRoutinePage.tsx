import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { ownExercises } from '../../../shared/model/ownRoutine'
import type { ExerciseTemplate, RoutineEdit, RoutineProposal } from '../../../shared/types/types'
import { CoachIcon } from '../../../shared/ui/icons'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { RoutineEditor } from '../components/RoutineEditor'

const DEFAULT_REQUEST = 'Proponi una scheda adatta a come sto andando, tenendo conto dei miei infortuni.'

/** Ask Claude for a routine, read the draft, edit it, review the changes and save it in Ghisa. */
export function ProposeRoutinePage() {
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  // Prefilled when coming from «Chiedi al coach di adeguare»; Claude is asked only on the button.
  const given = (useLocation().state as { request?: string } | null)?.request
  const [request, setRequest] = useState(given ?? DEFAULT_REQUEST)
  const coach = useCoach()
  const form = useRef<HTMLFormElement>(null)
  const [proposal, setProposal] = useState<{ id: string; data: RoutineProposal } | null>(null)
  const [created, setCreated] = useState<RoutineEdit | null>(null)

  // A new answer replaces the one on screen and what was changed in it.
  const mayReplace = () => !proposal || created != null || confirmLeave()

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mayReplace()) return
    setCreated(null)
    coach.ask(() =>
      sendJson<RoutineProposal>('POST', '/api/routine-proposals', { request })
        // The routine gets its id now: saving twice makes one.
        .then((data) => setProposal({ id: crypto.randomUUID(), data })),
    )
  }

  return (
    <>
      <PageTitle
        className="routine-page-title"
        title="Nuova scheda con il coach"
        subtitle="Il coach propone una bozza, tu la rivedi e decidi se salvarla"
      />
      <Panel title="Cosa ti serve?">
        <form className="form" ref={form} onSubmit={ask}>
          <label className="field">
            La tua richiesta
            <textarea
              className="input"
              rows={3}
              maxLength={1000}
              required
              value={request}
              onChange={(e) => setRequest(e.target.value)}
            />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit" disabled={coach.busy || request.trim() === ''}>
              <CoachIcon size={16} aria-hidden="true" />
              {proposal ? "Chiedi un'altra proposta" : 'Chiedi al coach'}
            </button>
            <Link className="btn btn-ghost" to="/schede">
              Torna alle schede
            </Link>
          </div>
        </form>
      </Panel>
      <CoachWaiting
        coach={coach}
        doing="Il coach sta preparando la scheda…"
        // What the form says now, not what was sent before.
        onRetry={() => form.current?.requestSubmit()}
      />
      {created && (
        <p className="state state-ok" role="status">
          Scheda «{created.title}» salvata in Ghisa.{' '}
          <Link className="link" to="/schede">
            Vai alle schede
          </Link>
        </p>
      )}
      {proposal && !created && (
        <>
          <Panel title="La proposta del coach">
            <p>{proposal.data.rationale}</p>
            {proposal.data.unmatched.length > 0 && (
              <p className="state" role="status">
                Il coach ha nominato esercizi che non trovo nell'elenco e che ho lasciato fuori:{' '}
                {proposal.data.unmatched.join(', ')}. Cercali e aggiungili a mano qui sotto.
              </p>
            )}
            <p className="mute fineprint">
              È una bozza di un assistente, non un consiglio medico: controllala, soprattutto se hai un infortunio.
              Nulla è salvato finché non premi «Salva scheda».
            </p>
          </Panel>
          <Loaded state={templates}>
            {(list) => (
              <RoutineEditor
                key={proposal.id}
                mode="create"
                templates={list}
                onSaved={setCreated}
                original={{
                  id: proposal.id,
                  title: proposal.data.title,
                  updatedAt: '',
                  exercises: ownExercises(proposal.data.exercises),
                }}
              />
            )}
          </Loaded>
        </>
      )}
    </>
  )
}
