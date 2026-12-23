import { Check, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Chips, Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import type { ExerciseTemplate, ProgramProposal, RoutineEdit } from '../lib/types'
import { useApi } from '../lib/useApi'
import { RoutineEditor } from './RoutineEditor'

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6]

/** Ask Claude for a program (one routine per training day), edit each day, create them on Hevy one at a time. */
export function ProgramPage() {
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const [days, setDays] = useState(3)
  const [goal, setGoal] = useState('')
  const [request, setRequest] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [program, setProgram] = useState<{ id: number; data: ProgramProposal } | null>(null)
  const [created, setCreated] = useState<Record<number, RoutineEdit>>({})
  const [shown, setShown] = useState(0)

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    setAsking(true)
    setError(null)
    sendJson<ProgramProposal>('POST', '/api/program-proposals', { daysPerWeek: days, goal, request })
      .then((data) => { setProgram({ id: (program?.id ?? 0) + 1, data }); setCreated({}); setShown(0) })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setAsking(false))
  }

  const dayOptions = (program?.data.days ?? []).map((day, i) => ({ value: String(i), label: `${created[i] ? '✓ ' : ''}Giorno ${i + 1} · ${day.name}` }))
  const done = Object.keys(created).length

  return (
    <>
      <PageTitle title="Nuovo programma con Claude" subtitle="Un allenamento per ogni giorno: li rivedi uno per uno e li crei su Hevy quando vuoi" />
      <Panel title="Il tuo allenamento">
        <form className="form" onSubmit={ask}>
          <div className="field">Quanti giorni a settimana ti alleni?
            <Chips label="Giorni a settimana" options={DAY_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))} value={String(days)} onChange={(v) => setDays(Number(v))} />
          </div>
          <label className="field">Obiettivo (facoltativo)
            <input className="input" maxLength={200} value={goal} placeholder="Per esempio: massa, ricomposizione, rientro dall'infortunio" onChange={(e) => setGoal(e.target.value)} />
          </label>
          <label className="field">Altre indicazioni (facoltativo)
            <textarea className="input" rows={2} maxLength={1000} value={request} onChange={(e) => setRequest(e.target.value)} />
          </label>
          {error && <p className="state state-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="btn" type="submit" disabled={asking}>
              <Sparkles size={16} aria-hidden="true" />{asking ? 'Claude sta pensando…' : program ? 'Chiedi un altro programma' : 'Chiedi a Claude'}
            </button>
            <Link className="btn btn-ghost" to="/schede">Torna alle schede</Link>
          </div>
        </form>
      </Panel>
      {program && (
        <>
          <Panel title={program.data.title}>
            <p>{program.data.rationale}</p>
            <p className="mute fineprint">
              È una bozza di un assistente, non un consiglio medico: controllala, soprattutto se hai un infortunio. Nulla è
              salvato finché non premi «Crea su Hevy» su ogni giorno. {done > 0 && `Create finora: ${done} su ${program.data.days.length}.`}
            </p>
            {program.data.days.length !== days && (
              <p className="state" role="status">Claude ha proposto {program.data.days.length} giorni invece di {days}: puoi comunque creare solo quelli che ti servono.</p>
            )}
            <Chips label="Giorno" options={dayOptions} value={String(shown)} onChange={(v) => setShown(Number(v))} />
          </Panel>
          <Loaded state={templates}>
            {(list) => program.data.days.map((day, i) => (
              <div key={`${program.id}-${i}`} hidden={shown !== i}>
                {created[i] ? (
                  <p className="state state-ok" role="status">
                    <Check size={16} aria-hidden="true" /> «{created[i].title}» creata anche su Hevy. <Link className="link" to="/schede">Vai alle schede</Link>
                  </p>
                ) : (
                  <>
                    {day.unmatched.length > 0 && (
                      <p className="state" role="status">Esercizi nominati da Claude che non trovo e ho lasciato fuori: {day.unmatched.join(', ')}.</p>
                    )}
                    <RoutineEditor mode="create" templates={list} onSaved={(saved) => setCreated((c) => ({ ...c, [i]: saved }))}
                      original={{ id: '', title: `${program.data.title} · ${day.name}`, updatedAt: '', exercises: day.exercises }} />
                  </>
                )}
              </div>
            ))}
          </Loaded>
        </>
      )}
    </>
  )
}
