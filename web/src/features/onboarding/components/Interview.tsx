import { ChevronDown } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { todayIso } from '../../../shared/format/format'
import { INJURY_KINDS, MUSCLE_KEYS, muscleLabel } from '../../../shared/format/labels'
import { HttpError, useApi } from '../../../shared/hooks/useApi'
import {
  ALLERGIES,
  type Answers,
  BODY_AREAS,
  BUDGETS,
  type Choice,
  COOKING,
  chosenKind,
  type Draft,
  describe,
  EQUIPMENT,
  excess,
  GOALS,
  italianDate,
  limitOf,
  MINUTES,
  NONE,
  openFor,
  START,
  suggest,
  TASTES,
  TOOLS,
  TOPICS,
  tooLong,
  toRequest,
} from '../../../shared/model/interview'
import { useDraft } from '../../../shared/model/nutrition'
import { INTERVIEW_KEY, writeFlag } from '../../../shared/model/setup'
import { WEEKDAYS } from '../../../shared/model/week'
import type { Profile } from '../../../shared/types/profile'
import type { Injury, InjuryKind, Session } from '../../../shared/types/types'
import { Loaded } from '../../../shared/ui/ui'
import { StepAdvice } from './StepAdvice'

const DOUBLE_TAP_MS = 400

/** Where the reminder that the coach is not a doctor matters: the start, health, and before confirming. */
const DISCLAIMED = [undefined, 'ache', 'allergies']

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

function Pick({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}

/** What is not needed at first: folded, open if something is already there. */
function Fold({ label, filled = false, children }: { label: string; filled?: boolean; children: ReactNode }) {
  const [open] = useState(filled)
  return (
    <details open={open}>
      <summary>
        {label}
        <ChevronDown className="chevron" size={16} aria-hidden="true" />
      </summary>
      <div className="stack">{children}</div>
    </details>
  )
}

/** Free text folded away; the counter shows only near the longest length. */
function OwnWords({
  label,
  value,
  onChange,
  max,
  summary = 'Aggiungi con parole tue',
}: {
  label: string
  value: string
  onChange: (next: string) => void
  max: number
  summary?: string
}) {
  return (
    <Fold label={summary} filled={value !== ''}>
      <label className="field">
        {label}
        <textarea className="input" rows={2} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      {value.length >= max * 0.8 && (
        <span className="mute fineprint">
          {value.length} di {max} caratteri
        </span>
      )}
    </Fold>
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
  field,
}: {
  legend: string
  options: readonly string[]
  value: Choice
  onChange: (next: Choice) => void
  single?: boolean
  /** The label of the free text; without it there is none. */
  other?: string
  /** The saved line these choices end up in: it has a longest length. */
  field: Parameters<typeof excess>[0]
}) {
  const press = (option: string) => {
    let picked = toggle(value.picked, option)
    // «Nessuna» and the single choices stand alone.
    if (picked.includes(option)) picked = single || option === NONE ? [option] : picked.filter((o) => o !== NONE)
    onChange({ ...value, picked })
  }
  // Room left in the saved line after the choices and the separator.
  const chosen = value.picked.join(', ').length
  const room = Math.max(0, limitOf(field) - (chosen && chosen + 2))
  const over = excess(field, value)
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
        <OwnWords
          label={other}
          max={room}
          value={value.other}
          onChange={(text) => onChange({ ...value, other: text })}
        />
      )}
      {over > 0 && (
        <p className="state state-error" role="alert">
          Testo troppo lungo: togli {over} caratteri, oppure una scelta.
        </p>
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
      field="goal"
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
        field="equipment"
      />
      <OwnWords
        summary="Aggiungi esercizi che ami o eviti"
        label="Esercizi che ami o eviti"
        max={1000}
        value={a.preferences}
        onChange={(preferences) => set({ preferences })}
      />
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
            {openFor(open, a.ache.bodyArea) && (
              <p className="mute" role="status">
                Ho già annotato «{openFor(open, a.ache.bodyArea)!.bodyArea}»: aggiungo lì quello che scrivi.
              </p>
            )}
            <fieldset className="field">
              <legend>Dove</legend>
              <div className="chips">
                {BODY_AREAS.map((area) => (
                  <Pick
                    key={area}
                    pressed={!a.ache.typed && a.ache.bodyArea === area}
                    onClick={() => ache({ bodyArea: area, typed: false })}
                  >
                    {area}
                  </Pick>
                ))}
              </div>
              <label className="field">
                Oppure scrivi la zona
                <input
                  className="input"
                  placeholder="es. spalla destra"
                  maxLength={80}
                  value={a.ache.typed ? a.ache.bodyArea : ''}
                  onChange={(e) => ache({ bodyArea: e.target.value, typed: true })}
                />
              </label>
            </fieldset>
            <fieldset className="field">
              <legend>Di che tipo</legend>
              <div className="chips">
                {Object.entries(INJURY_KINDS).map(([value, label]) => (
                  <Pick
                    key={value}
                    pressed={chosenKind(a.ache, open) === value}
                    onClick={() => ache({ kind: value as InjuryKind })}
                  >
                    {label}
                  </Pick>
                ))}
              </div>
            </fieldset>
            <OwnWords
              label="Come stai ora"
              max={1000}
              value={a.ache.currentCondition}
              onChange={(currentCondition) => ache({ currentCondition })}
            />
            <Fold label={`Da quando: ${a.ache.startedOn === todayIso() ? 'oggi' : italianDate(a.ache.startedOn)}`}>
              <label className="field">
                Da quando
                <input
                  className="input"
                  type="date"
                  max={todayIso()}
                  value={a.ache.startedOn}
                  onChange={(e) =>
                    ache({ startedOn: e.target.value && e.target.value < todayIso() ? e.target.value : todayIso() })
                  }
                />
              </label>
            </Fold>
            <Fold label="Muscoli coinvolti (facoltativo)" filled={a.ache.muscleGroups.length > 0}>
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
            </Fold>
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
      field="allergies"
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
        field="kitchen"
      />
      <Choices
        legend="Spesa per mangiare"
        options={BUDGETS}
        value={a.budget}
        onChange={(budget) => set({ budget })}
        single
        other="Una cifra o altro"
        field="budget"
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
      field="foodTastes"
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
  // Never past the first screen still to answer: an entry left in the history after «Conferma» starts over.
  const first = TOPICS.findIndex((t) => !draft.done[t.id])
  const reached = first < 0 ? summary : first + 1
  // Each screen is an entry of the history, so that the back gesture goes back one question.
  const location = useLocation()
  const entry = location.state as { q?: number; review?: boolean } | null
  const at = Math.min(entry?.q ?? draft.at, reached)
  const review = entry?.review === true
  const topic = TOPICS[at - 1]
  const open = injuries.filter((i) => i.status !== 'RESOLVED')
  const push = (q: number, more: { review?: boolean; replace?: boolean } = {}) =>
    navigate(location.pathname + location.search, { replace: more.replace, state: { q, review: more.review } })
  // Arriving, or coming back after closing the app: the screens before this one go in the history.
  const built = useRef(false)
  useEffect(() => {
    if (built.current || entry?.q != null) return
    built.current = true
    push(0, { replace: true })
    for (let q = 1; q <= at; q++) push(q)
  })
  // Once sent, the draft is not written again.
  const sent = useRef(false)
  useEffect(() => {
    if (!sent.current && entry?.q != null && entry.q !== draft.at) setDraft({ ...draft, at: entry.q })
  })
  // «Esci dalla guida» while saving: the answer arrives, the user stays where they went.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  // The browser must not put the old position back on «indietro»: each question starts from the top.
  useEffect(() => {
    const before = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = before
    }
  }, [])
  useEffect(() => {
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    title.current?.focus({ preventScroll: true })
  }, [at])
  // The buttons stay under the thumb: the second tap of a double one must not answer the next screen.
  const tapped = useRef(0)
  const once = (act: () => void) => () => {
    const now = Date.now()
    if (now - tapped.current < DOUBLE_TAP_MS) return
    tapped.current = now
    act()
  }

  const leave = (how: 'yes' | 'skip') => {
    // What was accepted is what gets saved, also if the suggestion changes later.
    const seen =
      how === 'yes'
        ? Object.fromEntries(topic.fields.map((field) => [field, answers[field]]))
        : ({} as Partial<Answers>)
    setDraft({
      ...draft,
      at: review ? summary : at + 1,
      answers: { ...draft.answers, ...seen },
      done: { ...draft.done, [topic.id]: how },
    })
    if (review) navigate(-1)
    else push(at + 1)
  }
  const change: Change = (patch) => setDraft({ ...draft, answers: { ...draft.answers, ...patch } })
  // What the coach reads: this screen first, so that a cut never takes it, then the ones answered so far.
  const onScreen = () =>
    [...TOPICS.filter((t) => t === topic), ...TOPICS.filter((t) => t !== topic)]
      .filter((t) => (t === topic ? t.id !== 'ache' || answers.ache.has : draft.done[t.id] === 'yes'))
      .map((t) => `${t.short}: ${describe(t.id, answers, open)}`)
      .join('\n')
  const long = (t: (typeof TOPICS)[number]) => draft.done[t.id] === 'yes' && tooLong(t, answers)
  const confirm = () => {
    setSaving(true)
    setError(null)
    sendJson('POST', '/api/interview', toRequest(profile, answers, draft.done, open))
      .then(() => {
        sent.current = true
        clear()
        writeFlag(INTERVIEW_KEY, 'done')
        if (here.current) navigate('/guida/profilo', { replace: true, state: { answered: true } })
      })
      .catch((e: unknown) => {
        const why = e instanceof Error ? e.message : ''
        // A refused answer is not fixed by trying again.
        const next = e instanceof HttpError && e.status === 400 ? 'Correggile con «Modifica».' : ''
        setError(`Non salvato. ${why} Le risposte sono ancora qui. ${next}`)
        setSaving(false)
      })
  }
  const incomplete =
    !!topic &&
    (tooLong(topic, answers) ||
      (topic.id === 'ache' && (!answers.ache.has || (answers.ache.has === 'yes' && !answers.ache.bodyArea.trim()))))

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
        <p>
          {(!admin && topic?.id === 'allergies'
            ? 'Per ora le conservo soltanto: Ghisa non controlla le allergie.'
            : topic?.why) ?? (at === 0 ? 'Prima di partire vorrei conoscerti.' : 'Controlla, correggi e conferma.')}
        </p>
        {DISCLAIMED.includes(topic?.id) && (
          <p className="mute fineprint">Non sono un medico né un professionista della salute.</p>
        )}
      </div>

      {at === 0 && (
        <>
          <p>
            Ti chiedo obiettivo, giorni e durata degli allenamenti, fastidi, allergie, cucina, spesa e gusti. Mi servono{' '}
            {admin ? 'per adattare quello che ti propongo' : 'per tenerli nel tuo profilo'}. Puoi saltare ogni domanda.
          </p>
          <p>
            Non salvo niente finché non tocchi «Conferma» alla fine: fino ad allora le risposte restano su questo
            telefono
            {admin
              ? ', a meno che tu non tocchi «Chiedi al coach»: allora quelle date fin lì vanno subito a Claude, con quello che il coach ha già di te: profilo, note, infortuni, piano, settimana e orari. Dopo «Conferma» le invio insieme alle tue domande.'
              : '. Dopo, restano in Ghisa.'}
          </p>
        </>
      )}
      {topic && (
        <div className="stack" key={topic.id}>
          {SCREENS[topic.id](answers, change, open)}
          <StepAdvice topic={topic.id} onScreen={onScreen} answers={answers} onApply={change} />
        </div>
      )}
      {at === summary && (
        <ul className="interview-summary">
          {TOPICS.map((t, i) => (
            <li key={t.id}>
              <span>
                <strong>{t.short}</strong>
                <span className={draft.done[t.id] === 'yes' ? '' : 'mute'}>
                  {draft.done[t.id] === 'yes' ? describe(t.id, answers, open) : 'Saltata: non cambio niente'}
                </span>
                {long(t) && <span className="state-error">Testo troppo lungo: accorcialo.</span>}
              </span>
              <button
                className="btn btn-ghost"
                type="button"
                disabled={saving}
                aria-label={`Modifica: ${t.short}`}
                onClick={() => push(i + 1, { review: true })}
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
          <button className="btn btn-ghost" type="button" disabled={saving} onClick={once(() => navigate(-1))}>
            Indietro
          </button>
        )}
        {topic && (
          <button className="btn btn-ghost" type="button" onClick={once(() => leave('skip'))}>
            Salta
          </button>
        )}
        {at === summary ? (
          <button className="btn" type="button" disabled={saving || TOPICS.some(long)} onClick={once(confirm)}>
            {saving ? 'Salvo…' : 'Conferma'}
          </button>
        ) : (
          <button
            className="btn"
            type="button"
            disabled={incomplete}
            onClick={once(() => (topic ? leave('yes') : push(1)))}
          >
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
