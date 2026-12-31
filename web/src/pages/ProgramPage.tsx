import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { CoachWaiting, useCoach } from '../components/CoachWaiting'
import { CoachIcon } from '../components/icons'
import { Chips, Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { ownExercises, toOwnBody } from '../lib/ownRoutine'
import { exerciseErrors } from '../lib/routineEdit'
import type { ExerciseTemplate, Plan, ProgramProposal, RoutineEdit } from '../lib/types'
import { confirmLeave } from '../lib/unsaved'
import { useApi } from '../lib/useApi'
import { RoutineEditor } from './RoutineEditor'

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6]

/** Ask Claude for a program (one routine per training day), edit each day, name it, and save the whole program in Ghisa, in one folder. */
export function ProgramPage() {
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const [params] = useSearchParams()
  // `brief` comes from a phase of the plan, `request` from «Chiedi al coach di adeguare».
  const state = useLocation().state as { brief?: string; request?: string } | null
  const brief = state?.request ?? state?.brief ?? ''
  const adapting = state?.request != null
  const plan = useApi<Plan>('/api/plans/active')
  const phase =
    plan.status === 'ok' && params.get('plan') === plan.data.id
      ? plan.data.phases.find((p) => p.id === params.get('phase'))
      : undefined
  const [days, setDays] = useState(3)
  const [goal, setGoal] = useState('')
  const [request, setRequest] = useState(brief)
  const [linkError, setLinkError] = useState<string | null>(null)
  const planData = plan.status === 'ok' ? plan.data : null
  useEffect(() => {
    if (planData && (adapting || params.get('plan') === planData.id)) {
      setDays(planData.daysPerWeek)
      setGoal(planData.goal ?? '')
    }
  }, [planData, params, adapting])
  const coach = useCoach()
  const form = useRef<HTMLFormElement>(null)
  const [program, setProgram] = useState<{ id: number; data: ProgramProposal; routineIds: string[] } | null>(null)
  const [created, setCreated] = useState<Record<number, RoutineEdit>>({})
  const [shown, setShown] = useState(0)
  const [folderTitle, setFolderTitle] = useState('')
  const [drafts, setDrafts] = useState<Record<number, RoutineEdit>>({})
  const [dayErrors, setDayErrors] = useState<Record<number, string>>({})
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // A new answer replaces the one on screen and what was changed in it.
  const mayReplace = () => !program || pending.length === 0 || confirmLeave()

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mayReplace()) return
    const body = { daysPerWeek: days, goal, request }
    coach.ask(() =>
      sendJson<ProgramProposal>('POST', '/api/program-proposals', body).then((data) => {
        // Each routine gets its id now: a retry replaces, never doubles.
        setProgram({ id: (program?.id ?? 0) + 1, data, routineIds: data.days.map(() => crypto.randomUUID()) })
        setCreated({})
        setShown(0)
        setDrafts({})
        setDayErrors({})
        setCreateError(null)
        setFolderTitle((phase ? phase.name : data.title).slice(0, 100))
      }),
    )
  }

  const dayOptions = (program?.data.days ?? []).map((day, i) => ({
    value: String(i),
    label: `${created[i] ? '✓ ' : ''}Giorno ${i + 1} · ${day.name}`,
  }))
  const done = Object.keys(created).length
  const titleOf = (i: number, name: string) => `Giorno ${i + 1} – ${name}`
  const pending = (program?.data.days ?? []).map((_, i) => i).filter((i) => !created[i])

  const invalid = pending.some((i) => drafts[i]?.exercises.some((e) => exerciseErrors(e).length > 0))

  // Linking the same routine twice changes nothing: a retry simply sends the saved ones again.
  const link = async (ids: string[]) => {
    if (!phase || !planData) return
    setLinkError(null)
    for (const routineId of ids) {
      await sendJson('POST', `/api/plans/${planData.id}/phases/${phase.id}/routines`, { routineId }).catch(() =>
        setLinkError('La scheda è salvata, ma non sono riuscito a collegarla alla fase del piano.'),
      )
    }
  }

  const original = (i: number): RoutineEdit => ({
    id: program!.routineIds[i],
    title: titleOf(i, program!.data.days[i].name),
    updatedAt: '',
    exercises: ownExercises(program!.data.days[i].exercises),
  })

  // One after the other: a day that fails can be sent again with the others already saved.
  const createAll = async () => {
    if (!program) return
    setCreating(true)
    setCreateError(null)
    const errors: Record<number, string> = {}
    const ids = Object.values(created).map((r) => r.id)
    for (const i of pending) {
      try {
        const body = { ...toOwnBody(drafts[i] ?? original(i)), folder: folderTitle.trim() }
        const routine = await sendJson<RoutineEdit>('PUT', `/api/own-routines/${program.routineIds[i]}`, body)
        setCreated((c) => ({ ...c, [i]: routine }))
        ids.push(routine.id)
      } catch (e) {
        errors[i] = e instanceof Error ? e.message : 'Errore sconosciuto'
      }
    }
    await link(ids)
    setDayErrors(errors)
    if (Object.keys(errors).length > 0) setCreateError('Non tutte le schede sono salvate: controlla e riprova.')
    setCreating(false)
  }

  return (
    <>
      <PageTitle
        title="Nuovo programma con Claude"
        subtitle="Un allenamento per ogni giorno: li rivedi, dai un nome al programma e li salvi insieme, in una cartella"
      />
      {phase && (
        <p className="state" role="status">
          Schede per la fase «{phase.name}» del piano «{planData?.name}»: le schede che salvi vengono collegate alla
          fase.
        </p>
      )}
      {linkError && (
        <p className="state state-error" role="alert">
          {linkError}{' '}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => void link(Object.values(created).map((r) => r.id))}
          >
            Riprova il collegamento
          </button>
        </p>
      )}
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
              {program ? 'Chiedi un altro programma' : 'Chiedi a Claude'}
            </button>
            <Link className="btn btn-ghost" to="/schede">
              Torna alle schede
            </Link>
          </div>
        </form>
      </Panel>
      <CoachWaiting
        coach={coach}
        doing="Claude sta preparando il programma…"
        // What the form says now, not what was sent before.
        onRetry={() => form.current?.requestSubmit()}
      />
      {program && (
        <>
          <Panel title={program.data.title}>
            <p>{program.data.rationale}</p>
            <p className="mute fineprint">
              È una bozza di un assistente, non un consiglio medico: controllala, soprattutto se hai un infortunio.
              Nulla è salvato finché non premi «Salva» in fondo.
            </p>
            <label className="field">
              Nome del programma (diventa la cartella)
              <input
                className="input"
                maxLength={100}
                value={folderTitle}
                disabled={done > 0}
                onChange={(e) => setFolderTitle(e.target.value)}
              />
            </label>
            {program.data.days.length !== days && (
              <p className="state" role="status">
                Claude ha proposto {program.data.days.length} giorni invece di {days}: puoi comunque creare solo quelli
                che ti servono.
              </p>
            )}
            <Chips label="Giorno" options={dayOptions} value={String(shown)} onChange={(v) => setShown(Number(v))} />
          </Panel>
          <Loaded state={templates}>
            {(list) =>
              program.data.days.map((day, i) => (
                <div key={`${program.id}-${i}`} className="stack" hidden={shown !== i}>
                  {created[i] ? (
                    <p className="state state-ok" role="status">
                      <Check size={16} aria-hidden="true" /> «{created[i].title}» salvata in Ghisa.{' '}
                      <Link className="link" to="/schede">
                        Vai alle schede
                      </Link>
                    </p>
                  ) : (
                    <>
                      {day.unmatched.length > 0 && (
                        <p className="state" role="status">
                          Esercizi nominati da Claude che non trovo e ho lasciato fuori: {day.unmatched.join(', ')}.
                        </p>
                      )}
                      {dayErrors[i] && (
                        <p className="state state-error" role="alert">
                          Giorno {i + 1}: {dayErrors[i]}
                        </p>
                      )}
                      <RoutineEditor
                        mode="create"
                        templates={list}
                        hideActions
                        onSaved={() => undefined}
                        onChange={(draft) => setDrafts((c) => ({ ...c, [i]: draft }))}
                        original={original(i)}
                      />
                    </>
                  )}
                </div>
              ))
            }
          </Loaded>
          {pending.length > 0 ? (
            <Panel title="Salva il programma">
              <p>
                Nella cartella «{folderTitle.trim() || '…'}» salvo{' '}
                {pending.length === program.data.days.length ? `le ${pending.length}` : `le altre ${pending.length}`}{' '}
                schede, una per giorno.{done > 0 && ` Già salvate: ${done} su ${program.data.days.length}.`}
              </p>
              {createError && (
                <p className="state state-error" role="alert">
                  {createError}
                </p>
              )}
              <div className="form-actions">
                {invalid && (
                  <p className="state state-error">Correggi i valori segnalati nei giorni prima di salvare.</p>
                )}
                <button
                  className="btn"
                  type="button"
                  disabled={creating || invalid || folderTitle.trim() === ''}
                  onClick={createAll}
                >
                  {creating
                    ? 'Sto salvando…'
                    : done > 0
                      ? `Riprova le ${pending.length} mancanti`
                      : `Salva ${pending.length} schede in Ghisa`}
                </button>
              </div>
            </Panel>
          ) : (
            <p className="state state-ok" role="status">
              <Check size={16} aria-hidden="true" /> Programma «{folderTitle.trim()}» salvato: {done} schede nella
              stessa cartella.{' '}
              <Link className="link" to="/schede">
                Vai alle schede
              </Link>
            </p>
          )}
        </>
      )}
    </>
  )
}
