import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { reveal, SaveBar } from '../../../shared/feedback/Save'
import { confirmLeave, useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import {
  KIND_LABEL,
  MAX_PHASE_WEEKS,
  MAX_PHASES,
  MAX_TOTAL_WEEKS,
  plannedDays,
  plannedGoal,
  weeksText,
} from '../../../shared/model/plan'
import type { Profile } from '../../../shared/types/profile'
import type { PhaseInput, Plan, PlanProposal } from '../../../shared/types/types'
import { CoachIcon } from '../../../shared/ui/icons'
import { Chips, Panel } from '../../../shared/ui/ui'

const DAYS = ['1', '2', '3', '4', '5', '6']
const MONTHS = ['3', '6', '9', '12']
/** The offered duration closest to how long a plan lasts. */
const monthsOf = (plan: Plan) => {
  const months = (Date.parse(plan.endsOn) - Date.parse(plan.startsOn)) / (30.44 * 86_400_000)
  return MONTHS.reduce((best, m) => (Math.abs(Number(m) - months) < Math.abs(Number(best) - months) ? m : best))
}
const today = () => new Date().toLocaleDateString('sv-SE')

/** Ask Claude for the phases of the plan, change them, then confirm: only then is anything saved. */
export function NewPlan({
  onCreated,
  onCancel,
  request: given = '',
  like,
}: {
  onCreated: (plan: Plan) => void
  onCancel?: () => void
  /** Already written in the box; Claude is asked only on the button. */
  request?: string
  /** The plan being adapted: its days and duration are already chosen. */
  like?: Plan
}) {
  // Null until touched: what the profile already says shows meanwhile, also when it arrives late.
  const [chosenDays, setDays] = useState(like ? String(like.daysPerWeek) : null)
  const [months, setMonths] = useState(like ? monthsOf(like) : '12')
  const [typedGoal, setGoal] = useState(like?.goal ?? null)
  const profile = useApi<Profile>('/api/profile')
  const me = profile.status === 'ok' && !Array.isArray(profile.data) ? profile.data : undefined
  const days = chosenDays ?? String(plannedDays(me) ?? 4)
  const goal = typedGoal ?? plannedGoal(me)
  const [request, setRequest] = useState(given)
  const coach = useCoach()
  const form = useRef<HTMLFormElement>(null)
  const opened = !!onCancel
  useEffect(() => {
    if (opened) reveal(form.current)
  }, [opened])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [proposal, setProposal] = useState<PlanProposal | null>(null)
  const [phases, setPhases] = useState<PhaseInput[]>([])
  const [name, setName] = useState('')
  const [startsOn, setStartsOn] = useState(today())
  useUnsaved(proposal != null, saving)

  // A new answer replaces the one on screen and what was changed in it.
  const mayReplace = () => !proposal || confirmLeave()

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mayReplace()) return
    setError(null)
    const body = { daysPerWeek: Number(days), months: Number(months), goal, request }
    coach.ask(() =>
      sendJson<PlanProposal>('POST', '/api/plan-proposals', body).then((data) => {
        setProposal(data)
        setPhases(data.phases)
        setName(data.title)
      }),
    )
  }

  const total = phases.reduce((sum, phase) => sum + phase.weeks, 0)
  const change = (i: number, patch: Partial<PhaseInput>) =>
    setPhases(phases.map((phase, j) => (j === i ? { ...phase, ...patch } : phase)))
  const invalid =
    name.trim() === '' ||
    phases.length === 0 ||
    phases.length > MAX_PHASES ||
    total > MAX_TOTAL_WEEKS ||
    phases.some((p) => p.name.trim() === '' || !Number.isInteger(p.weeks) || p.weeks < 1 || p.weeks > MAX_PHASE_WEEKS)

  const create = () => {
    setSaving(true)
    setError(null)
    sendJson<Plan>('POST', '/api/plans', { name, goal, daysPerWeek: Number(days), startsOn, phases })
      .then(onCreated)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  return (
    <>
      <Panel title="Un piano nuovo">
        <form className="form reveal" ref={form} onSubmit={ask}>
          <div className="field">
            Giorni a settimana
            <Chips
              label="Giorni a settimana"
              options={DAYS.map((v) => ({ value: v, label: v }))}
              value={days}
              onChange={setDays}
            />
          </div>
          <div className="field">
            Per quanti mesi
            <Chips
              label="Mesi"
              options={MONTHS.map((v) => ({ value: v, label: v }))}
              value={months}
              onChange={setMonths}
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
              {proposal ? 'Chiedi un altro piano' : 'Chiedi al coach'}
            </button>
            {onCancel && !proposal && (
              <button className="btn btn-ghost" type="button" onClick={onCancel}>
                Annulla
              </button>
            )}
          </div>
        </form>
      </Panel>
      <CoachWaiting
        coach={coach}
        doing="Il coach sta preparando il piano…"
        onRetry={() => form.current?.requestSubmit()}
      />
      {proposal && (
        <Panel title="La proposta del coach">
          <p>{proposal.rationale}</p>
          <p className="mute fineprint">
            È una bozza di un assistente basata sui dati che ha (pochi), non un consiglio medico né di un allenatore:
            cambiala come ti serve. Nulla è salvato finché non premi «Crea il piano».
          </p>
          <label className="field">
            Nome del piano
            <input className="input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            Inizia il
            <input className="input" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </label>
          <ol className="phase-list">
            {phases.map((phase, i) => (
              <li key={i} className="phase-row">
                <span className="chip-static">{KIND_LABEL[phase.kind]}</span>
                <input
                  className="input"
                  aria-label={`Nome fase ${i + 1}`}
                  maxLength={80}
                  value={phase.name}
                  onChange={(e) => change(i, { name: e.target.value })}
                />
                <input
                  className="input input-small"
                  aria-label={`Settimane fase ${i + 1}`}
                  type="number"
                  min={1}
                  max={MAX_PHASE_WEEKS}
                  value={phase.weeks}
                  onChange={(e) => change(i, { weeks: Number(e.target.value) })}
                />
                <span className="mute">sett.</span>
                <button
                  className="btn btn-ghost"
                  type="button"
                  aria-label={`Togli la fase ${i + 1}`}
                  onClick={() => setPhases(phases.filter((_, j) => j !== i))}
                >
                  <X size={16} aria-hidden="true" />
                </button>
                {phase.notes && <p className="mute fineprint phase-notes">{phase.notes}</p>}
              </li>
            ))}
          </ol>
          <p className={total > MAX_TOTAL_WEEKS ? 'state state-error' : 'mute'}>
            In tutto {weeksText(total)}
            {total > MAX_TOTAL_WEEKS ? `: al massimo ${MAX_TOTAL_WEEKS}` : ''}.
          </p>
          <SaveBar dirty="Bozza non salvata" saving={saving} error={error}>
            <button className="btn" type="button" disabled={saving || invalid} onClick={create}>
              Crea il piano
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={saving}
              onClick={() => {
                setProposal(null)
                setError(null)
                onCancel?.()
              }}
            >
              Annulla
            </button>
          </SaveBar>
        </Panel>
      )}
    </>
  )
}
