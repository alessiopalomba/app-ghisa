import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useIsAdmin } from '../components/AuthGate'
import { Loaded } from '../components/ui'
import { sendJson } from '../lib/api'
import {
  ALLERGIES,
  type Answers,
  BODY_AREAS,
  BUDGETS,
  type Choice,
  COOKING,
  type Draft,
  describe,
  EQUIPMENT,
  GOALS,
  MINUTES,
  NONE,
  START,
  suggest,
  TASTES,
  TOOLS,
  TOPICS,
  toRequest,
} from '../lib/interview'
import { INJURY_KINDS, MUSCLE_KEYS, muscleLabel } from '../lib/labels'
import { useDraft } from '../lib/nutrition'
import type { Injury, InjuryKind, Session } from '../lib/types'
import { useApi } from '../lib/useApi'
import { WEEKDAYS } from '../lib/week'
import { todayIso } from './InjuryForm'
import type { Profile } from './ProfilePage'

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

function Pick({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}

/** Large choices and, under them, the user's own words. */
function Choices({
  legend,
  options,
  value,
  onChange,
  single = false,
  other,
  max,
}: {
  legend: string
  options: readonly string[]
  value: Choice
  onChange: (next: Choice) => void
  single?: boolean
  /** The label of the free text; without it there is none. */
  other?: string
  max?: number
}) {
  const press = (option: string) => {
    let picked = toggle(value.picked, option)
    // «Nessuna» and the single choices stand alone.
    if (picked.includes(option)) picked = single || option === NONE ? [option] : picked.filter((o) => o !== NONE)
    onChange({ ...value, picked })
  }
  // Room left in the saved line after the choices and the separator.
  const room = max && max - value.picked.join(', ').length - 2
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((option) => (
          <Pick key={option} pressed={value.picked.includes(option)} onClick={() => press(option)}>
            {option}
          </Pick>
        ))}
      </div>
      {other && (
        <label className="field">
          {other}
          <textarea
            className="input"
            rows={2}
            maxLength={room}
            value={value.other}
            onChange={(e) => onChange({ ...value, other: e.target.value })}
          />
        </label>
      )}
    </fieldset>
  )
}

type Change = (patch: Partial<Answers>) => void

const SCREENS: Record<string, (a: Answers, set: Change, open: Injury[]) => ReactNode> = {
  goal: (a, set) => (
    <Choices
      legend="Anche più di uno"
      options={GOALS}
      value={a.goal}
      onChange={(goal) => set({ goal })}
      other="Con parole tue"
      max={300}
    />
  ),
  days: (a, set) => (
    <>
      <fieldset className="field">
        <legend>Giorni della palestra: {a.weekdays.length} a settimana</legend>
        <div className="chips">
          {WEEKDAYS.map((name, i) => (
            <Pick
              key={name}
              pressed={a.weekdays.includes(i + 1)}
              onClick={() => set({ weekdays: toggle(a.weekdays, i + 1).sort() })}
            >
              {name}
            </Pick>
          ))}
        </div>
      </fieldset>
      <label className="field">
        A che ora inizi di solito
        <input className="input" type="time" value={a.time} onChange={(e) => set({ time: e.target.value })} />
      </label>
    </>
  ),
  session: (a, set) => (
    <>
      <fieldset className="field">
        <legend>Minuti per seduta</legend>
        <div className="chips">
          {[...new Set([...MINUTES, a.minutes])].map((m) => (
            <Pick key={m} pressed={a.minutes === m} onClick={() => set({ minutes: m })}>
              {m} minuti
            </Pick>
          ))}
        </div>
      </fieldset>
      <Choices
        legend="Con cosa ti alleni"
        options={EQUIPMENT}
        value={a.equipment}
        onChange={(equipment) => set({ equipment })}
        other="Altro che hai"
        max={500}
      />
      <label className="field">
        Esercizi che ami o eviti
        <textarea
          className="input"
          rows={2}
          maxLength={1000}
          value={a.preferences}
          onChange={(e) => set({ preferences: e.target.value })}
        />
      </label>
    </>
  ),
  ache: (a, set, open) => {
    const ache = (patch: Partial<Answers['ache']>) => set({ ache: { ...a.ache, ...patch } })
    return (
      <>
        {open.length > 0 && <p>Ho già annotato: {open.map((i) => i.bodyArea).join(', ')}.</p>}
        <div className="chips">
          <Pick pressed={a.ache.has === 'no'} onClick={() => ache({ has: 'no' })}>
            {open.length > 0 ? 'Niente di nuovo' : 'No, sto bene'}
          </Pick>
          <Pick pressed={a.ache.has === 'yes'} onClick={() => ache({ has: 'yes' })}>
            Sì
          </Pick>
        </div>
        {a.ache.has === 'yes' && (
          <>
            <fieldset className="field">
              <legend>Dove</legend>
              <div className="chips">
                {BODY_AREAS.map((area) => (
                  <Pick key={area} pressed={a.ache.bodyArea === area} onClick={() => ache({ bodyArea: area })}>
                    {area}
                  </Pick>
                ))}
              </div>
              <input
                className="input"
                aria-label="Zona del corpo"
                placeholder="es. spalla destra"
                maxLength={80}
                value={a.ache.bodyArea}
                onChange={(e) => ache({ bodyArea: e.target.value })}
              />
            </fieldset>
            <fieldset className="field">
              <legend>Di che tipo</legend>
              <div className="chips">
                {Object.entries(INJURY_KINDS).map(([value, label]) => (
                  <Pick key={value} pressed={a.ache.kind === value} onClick={() => ache({ kind: value as InjuryKind })}>
                    {label}
                  </Pick>
                ))}
              </div>
            </fieldset>
            <label className="field">
              Da quando
              <input
                className="input"
                type="date"
                max={todayIso()}
                value={a.ache.startedOn}
                onChange={(e) => ache({ startedOn: e.target.value || todayIso() })}
              />
            </label>
            <label className="field">
              Come stai ora
              <textarea
                className="input"
                rows={2}
                maxLength={1000}
                value={a.ache.currentCondition}
                onChange={(e) => ache({ currentCondition: e.target.value })}
              />
            </label>
            <details>
              <summary>Muscoli coinvolti (facoltativo)</summary>
              <div className="chips">
                {MUSCLE_KEYS.map((key) => (
                  <Pick
                    key={key}
                    pressed={a.ache.muscleGroups.includes(key)}
                    onClick={() => ache({ muscleGroups: toggle(a.ache.muscleGroups, key) })}
                  >
                    {muscleLabel(key)}
                  </Pick>
                ))}
              </div>
            </details>
          </>
        )}
      </>
    )
  },
  allergies: (a, set) => (
    <Choices
      legend="Scegli quelle che ti riguardano"
      options={ALLERGIES}
      value={a.allergies}
      onChange={(allergies) => set({ allergies })}
      other="Altro, o dettagli"
      max={500}
    />
  ),
  kitchen: (a, set) => (
    <>
      <Choices
        legend="Cosa hai, e quanto tempo"
        options={[...TOOLS, ...COOKING]}
        value={a.kitchen}
        onChange={(kitchen) => set({ kitchen })}
        other="Altro sulla tua cucina"
        max={500}
      />
      <Choices
        legend="Spesa per mangiare"
        options={BUDGETS}
        value={a.budget}
        onChange={(budget) => set({ budget })}
        single
        other="Una cifra o altro"
        max={300}
      />
    </>
  ),
  tastes: (a, set) => (
    <Choices
      legend="Scegli, se ti riconosci"
      options={TASTES}
      value={a.foodTastes}
      onChange={(foodTastes) => set({ foodTastes })}
      other="Piatti che ami e cose che non mangi"
      max={1000}
    />
  ),
}

function Screens({
  profile,
  sessions,
  diet,
  injuries,
}: {
  profile: Profile
  sessions: Session[]
  diet: string | null
  injuries: Injury[]
}) {
  const admin = useIsAdmin()
  const navigate = useNavigate()
  const [draft, setDraft, clear] = useDraft<Draft>('interview', START)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const answers: Answers = { ...suggest(profile, sessions, diet, todayIso()), ...draft.answers }
  const summary = TOPICS.length + 1
  const at = Math.min(draft.at, summary)
  const topic = TOPICS[at - 1]
  const open = injuries.filter((i) => i.status !== 'RESOLVED')
  useEffect(() => {
    title.current?.scrollIntoView?.({ block: 'start' })
    title.current?.focus({ preventScroll: true })
  }, [at])

  const go = (to: number, more: Partial<Draft> = {}) => setDraft({ ...draft, at: to, ...more })
  const leave = (how: 'yes' | 'skip') => {
    // What was accepted is what gets saved, also if the suggestion changes later.
    const seen =
      how === 'yes'
        ? Object.fromEntries(topic.fields.map((field) => [field, answers[field]]))
        : ({} as Partial<Answers>)
    go(draft.review ? summary : at + 1, {
      review: false,
      answers: { ...draft.answers, ...seen },
      done: { ...draft.done, [topic.id]: how },
    })
  }
  const confirm = () => {
    setSaving(true)
    setError(null)
    sendJson('POST', '/api/interview', toRequest(profile, answers, draft.done))
      .then(() => {
        clear()
        navigate('/guida/profilo', { replace: true })
      })
      .catch((e: unknown) => {
        setError(`Non salvato. ${e instanceof Error ? e.message : ''} Le risposte sono ancora qui: riprova.`)
        setSaving(false)
      })
  }
  const incomplete =
    topic?.id === 'ache' && (!answers.ache.has || (answers.ache.has === 'yes' && !answers.ache.bodyArea.trim()))

  return (
    <div className="interview stack">
      <div className="setup-head">
        <div className="setup-bar">
          <span className="mute">{topic ? `Domanda ${at} di ${TOPICS.length}` : 'Il coach'}</span>
          <Link className="link" to="/">
            Esci dalla guida
          </Link>
        </div>
        <h1 ref={title} tabIndex={-1}>
          {topic?.question ?? (at === 0 ? 'Ciao, sono il tuo coach' : 'Ho capito bene?')}
        </h1>
        <p>{topic?.why ?? (at === 0 ? 'Prima di partire vorrei conoscerti.' : 'Controlla, correggi e conferma.')}</p>
        <p className="mute fineprint">Non sono un medico né un professionista della salute.</p>
      </div>

      {at === 0 && (
        <>
          <p>
            Ti chiedo obiettivo, giorni e durata degli allenamenti, fastidi, allergie, cucina, spesa e gusti. Mi servono
            per adattare quello che ti propongo. Puoi saltare ogni domanda.
          </p>
          <p>
            Non salvo niente finché non tocchi «Conferma» alla fine: fino ad allora le risposte restano su questo
            telefono. {admin ? 'Dopo, le invio a Claude insieme alle tue domande.' : 'Dopo, restano in Ghisa.'}
          </p>
        </>
      )}
      {topic &&
        SCREENS[topic.id](answers, (patch) => setDraft({ ...draft, answers: { ...draft.answers, ...patch } }), open)}
      {at === summary && (
        <ul className="interview-summary">
          {TOPICS.map((t, i) => (
            <li key={t.id}>
              <span>
                <strong>{t.short}</strong>
                <span className={draft.done[t.id] === 'yes' ? '' : 'mute'}>
                  {draft.done[t.id] === 'yes' ? describe(t.id, answers) : 'Saltata: non cambio niente'}
                </span>
              </span>
              <button
                className="btn btn-ghost"
                type="button"
                disabled={saving}
                aria-label={`Modifica: ${t.short}`}
                onClick={() => go(i + 1, { review: true })}
              >
                Modifica
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}

      <div className="setup-nav">
        {at > 0 && (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={saving}
            onClick={() => go(at - 1, { review: false })}
          >
            Indietro
          </button>
        )}
        {topic && (
          <button className="btn btn-ghost" type="button" onClick={() => leave('skip')}>
            Salta
          </button>
        )}
        {at === summary ? (
          <button className="btn" type="button" disabled={saving} onClick={confirm}>
            {saving ? 'Salvo…' : 'Conferma'}
          </button>
        ) : (
          <button className="btn" type="button" disabled={incomplete} onClick={() => (topic ? leave('yes') : go(1))}>
            {topic ? 'Avanti' : 'Iniziamo'}
          </button>
        )}
      </div>
    </div>
  )
}

/** The first step of the guided setup: the coach introduces itself and asks, one topic for each screen. */
export function Interview() {
  const profile = useApi<Profile>('/api/profile')
  const week = useApi<{ sessions?: Session[] }>('/api/week/schedule')
  const goal = useApi<{ goal?: { goal?: string } | null }>('/api/nutrition/goal')
  const injuries = useApi<Injury[]>('/api/injuries')
  // The suggestions come from these: they do not change under the user's fingers once shown.
  if ([week, goal, injuries].some((s) => s.status === 'loading')) return <p className="state">Carico…</p>
  return (
    <Loaded state={profile}>
      {(data) => (
        <Screens
          profile={data}
          sessions={(week.status === 'ok' && week.data.sessions) || []}
          diet={(goal.status === 'ok' && goal.data.goal?.goal) || null}
          injuries={injuries.status === 'ok' && Array.isArray(injuries.data) ? injuries.data : []}
        />
      )}
    </Loaded>
  )
}
