import { ChevronDown, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LogoutButton, useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { reveal, SaveBar, SaveStatus, StaleDraft } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { dayNames } from '../../../shared/model/interview'
import { followChange } from '../../../shared/model/linked'
import { dropDraft, hasDraft, useDraft } from '../../../shared/model/nutrition'
import { hhmm, WEEKDAYS } from '../../../shared/model/week'
import type { Profile } from '../../../shared/types/profile'
import { HevyActions } from '../../../shared/ui/HevyActions'
import { InjuryIcon } from '../../../shared/ui/icons'
import { SetupCard } from '../../../shared/ui/Setup'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { AppleHealth } from '../components/AppleHealth'
import { CoachNotes } from '../components/CoachNotes'
import { DayTimes } from '../components/DayTimes'
import { DeleteAccount } from '../components/DeleteAccount'
import { ResetData } from '../components/ResetData'
import { ThemeToggle } from '../components/ThemeToggle'

const TEXTS = [
  { key: 'goal', label: 'Obiettivo', max: 300, hint: 'es. più forza in panca senza fermarmi per la spalla' },
  { key: 'equipment', label: 'Attrezzatura', max: 500, hint: 'es. palestra completa' },
  { key: 'healthNotes', label: 'Salute', max: 1000, hint: 'malattie, farmaci, indicazioni del medico' },
  { key: 'preferences', label: 'Preferenze', max: 1000, hint: 'esercizi che ami o eviti, come ti piace allenarti' },
  { key: 'allergies', label: 'Allergie e intolleranze', max: 500, hint: 'es. lattosio' },
  { key: 'kitchen', label: 'Cucina', max: 500, hint: 'cosa hai per cucinare e quanto tempo' },
  { key: 'budget', label: 'Spesa per mangiare', max: 300, hint: 'es. spesa contenuta' },
  { key: 'foodTastes', label: 'Gusti a tavola', max: 1000, hint: 'cosa ami e cosa non mangi' },
] as const

const NUMBERS = [
  { key: 'birthYear', label: 'Anno di nascita', min: 1920, max: new Date().getFullYear() - 10 },
  { key: 'heightCm', label: 'Altezza (cm)', min: 100, max: 250 },
  { key: 'trainingYears', label: 'Anni di allenamento', min: 0, max: 80 },
  { key: 'daysPerWeek', label: 'Giorni a settimana', min: 1, max: 7 },
  { key: 'minutesPerSession', label: 'Minuti per seduta', min: 15, max: 300 },
] as const

const SEX = { MALE: 'Uomo', FEMALE: 'Donna', OTHER: 'Altro' } as const

/** What the guided setup needs to call the profile done, and how it names it. */
export const NEEDED = {
  birthYear: 'anno di nascita',
  sex: 'sesso',
  heightCm: 'altezza',
  trainingYears: 'anni di allenamento',
  equipment: 'attrezzatura',
} as const

const isNeeded = ({ key }: { key: string }) => key in NEEDED

const toForm = (profile: Profile): Record<string, string> => ({
  ...Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value == null ? '' : String(value)])),
  trainingTime: profile.trainingTime ? hhmm(profile.trainingTime) : '',
})

/** The weekdays travel as "1,3,5" in the form. */
const days = (value: string | undefined) => (value ? value.split(',').map(Number) : [])

const snapshot = (form: Record<string, string>) =>
  JSON.stringify(
    ['sex', 'trainingWeekdays', 'trainingTime', ...TEXTS.map((t) => t.key), ...NUMBERS.map((n) => n.key)].map(
      (key) => form[key] ?? '',
    ),
  )

/** The saved profile as text; «Modifica» turns it into the form, saving or «Annulla» turns it back. */
export function ProfileSection({
  initial,
  open = false,
  guided = false,
}: {
  initial: Profile
  open?: boolean
  /** In the guided setup: what is needed comes first and is marked, the rest is folded away. */
  guided?: boolean
}) {
  // What this page saved wins over `initial` until the reload brings it.
  const [sent, setSent] = useState<Profile | null>(null)
  const current = sent ?? initial
  // What is typed stays on the phone, with the data it started from, until saved or cancelled.
  const [draft, setDraft, clear] = useDraft<{ form: Record<string, string>; base: string } | null>('profile', null)
  const [editing, setEditing] = useState(() => open || hasDraft('profile'))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const stored = toForm(current)
  const base = snapshot(stored)
  // A draft from an older version has no answer for the newer fields: theirs is the stored one.
  const form = { ...stored, ...draft?.form }
  const dirty = snapshot(form) !== base
  const stale = dirty && draft != null && draft.base !== base
  useUnsaved(editing && dirty, saving)
  const close = () => {
    clear()
    setEditing(false)
  }
  const lacking = Object.entries(NEEDED)
    .filter(([key]) => !(editing ? form[key] : stored[key])?.trim())
    .map(([, name]) => name)
  const note = guided && lacking.length > 0 && (
    <p className="mute" role="status">
      Per completare il passo mancano: {lacking.join(', ')}.
    </p>
  )
  const mark = (key: string) =>
    guided && key in NEEDED ? (
      <span className="needed" title="necessario">
        {' '}
        *
      </span>
    ) : null

  if (!editing) {
    return (
      <>
        <SaveStatus saved={done && 'Profilo salvato.'} />
        {note}
        <div className="stack profile-read">
          <dl className="read-view">
            {(() => {
              const items: [string, string | null | undefined][] = [
                ...NUMBERS.map(({ key, label }) => {
                  const value =
                    key === 'daysPerWeek' ? (current.trainingWeekdays?.length ?? current[key]) : current[key]
                  return [label, value?.toString()] as [string, string | undefined]
                }),
                ['Sesso', current.sex && SEX[current.sex]],
                ['Giorni di allenamento', current.trainingWeekdays && dayNames(current.trainingWeekdays)],
                ['Ora di inizio', current.trainingTime && hhmm(current.trainingTime)],
                ...TEXTS.map(({ key, label }) => [label, current[key]] as [string, string | null]),
              ]
              const filled = items.filter(([, value]) => value?.trim())
              return (
                <>
                  {filled.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                  <div className="profile-empty-count">
                    <dt>Campi vuoti</dt>
                    <dd>{items.length - filled.length}</dd>
                  </div>
                </>
              )
            })()}
          </dl>
          <div className="form-actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setDone(false)
                setError(null)
                setEditing(true)
              }}
            >
              <Pencil size={16} aria-hidden="true" />
              Modifica
            </button>
          </div>
        </div>
      </>
    )
  }
  const set = (key: string, value: string, more: Record<string, string> = {}) => {
    setError(null)
    const next = { ...form, [key]: value, ...more }
    if (snapshot(next) === base) clear()
    else setDraft({ form: next, base: draft?.base ?? base })
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const weekdays = days(form.trainingWeekdays)
    const body = {
      sex: form.sex || null,
      trainingWeekdays: weekdays.length > 0 ? weekdays : null,
      trainingTime: form.trainingTime || null,
      ...Object.fromEntries(TEXTS.map(({ key }) => [key, form[key]?.trim() || null])),
      ...Object.fromEntries(NUMBERS.map(({ key }) => [key, form[key] ? Number(form[key]) : null])),
      ...(weekdays.length > 0 && { daysPerWeek: weekdays.length }),
    } as Profile
    sendJson('PUT', '/api/profile', body)
      .then(() => {
        setSent(body)
        close()
        setDone(true)
        followChange({ kind: 'PROFILE', profile: current })
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  // With the days chosen, how many they are is not another answer.
  const chosenDays = days(form.trainingWeekdays).length
  const counted = (key: string) => key === 'daysPerWeek' && chosenDays > 0
  const number = ({ key, label, min, max }: (typeof NUMBERS)[number]) => (
    <label className="field" key={key}>
      <span>
        {label}
        {mark(key)}
      </span>
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={counted(key) ? chosenDays : (form[key] ?? '')}
        readOnly={counted(key)}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  )
  const sex = (
    <label className="field">
      <span>
        Sesso
        {mark('sex')}
      </span>
      <select className="input" value={form.sex ?? ''} onChange={(e) => set('sex', e.target.value)}>
        <option value="">Non indicato</option>
        {Object.entries(SEX).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
  const when = (
    <>
      <fieldset className="field">
        <legend>Giorni di allenamento (la corsa non conta)</legend>
        <div className="chips">
          {WEEKDAYS.map((name, i) => {
            const picked = days(form.trainingWeekdays)
            const on = picked.includes(i + 1)
            const next = on ? picked.filter((d) => d !== i + 1) : [...picked, i + 1].sort()
            return (
              <button
                key={name}
                type="button"
                className="chip"
                aria-pressed={on}
                onClick={() => set('trainingWeekdays', next.join(','), { daysPerWeek: String(next.length || '') })}
              >
                {name}
              </button>
            )
          })}
        </div>
      </fieldset>
      <label className="field">
        Ora di inizio
        <input
          className="input"
          type="time"
          value={form.trainingTime}
          onChange={(e) => set('trainingTime', e.target.value)}
        />
      </label>
    </>
  )
  const text = ({ key, label, max, hint }: (typeof TEXTS)[number]) => (
    <label className="field" key={key}>
      <span>
        {label}
        {mark(key)}
      </span>
      <textarea
        className="input"
        rows={2}
        maxLength={max}
        placeholder={hint}
        value={form[key] ?? ''}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  )

  return (
    <form className="form reveal" ref={open ? undefined : reveal} onSubmit={submit}>
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => setDraft({ form, base })} />}
      {note}
      {guided ? (
        <>
          <p className="mute fineprint">I campi con * servono a completare il passo.</p>
          <div className="food-values">
            {NUMBERS.filter(isNeeded).map(number)}
            {sex}
          </div>
          {TEXTS.filter(isNeeded).map(text)}
          <details>
            <summary>
              Altro (facoltativo)
              <ChevronDown className="chevron" size={16} aria-hidden="true" />
            </summary>
            <div className="stack">
              <div className="food-values">{NUMBERS.filter((f) => !isNeeded(f)).map(number)}</div>
              {when}
              {TEXTS.filter((f) => !isNeeded(f)).map(text)}
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="food-values">
            {NUMBERS.map(number)}
            {sex}
          </div>
          {when}
          {TEXTS.map(text)}
        </>
      )}
      <SaveBar dirty={dirty} saving={saving} error={error}>
        <button className="btn" type="submit" disabled={saving || stale}>
          Salva il profilo
        </button>
        <button className="btn btn-ghost" type="button" disabled={saving} onClick={close}>
          Annulla
        </button>
      </SaveBar>
    </form>
  )
}

export function ProfilePage() {
  const [reload, setReload] = useState(0)
  const profile = useApi<Profile>('/api/profile', reload)
  const admin = useIsAdmin()
  return (
    <>
      <PageTitle
        title="Profilo"
        subtitle={admin ? 'Quello che il coach deve sempre sapere di te' : 'Le tue informazioni e il tuo account'}
      />
      <div className="profile-page">
        <SetupCard />
      </div>
      <Panel title="I tuoi dati">
        <div className="stack">
          <Link className="btn btn-ghost" to="/guida/coach">
            Rispondi alle domande del coach
          </Link>
          <p className="mute fineprint">
            Ogni campo è facoltativo.{' '}
            {admin ? (
              <>
                Quello che scrivi viene salvato in Ghisa e inviato al coach, un servizio esterno, insieme alle tue
                domande (
                <a className="link" href="/privacy">
                  chi riceve i dati
                </a>
                ).
              </>
            ) : (
              'Quello che scrivi resta in Ghisa e serve per i calcoli sull’alimentazione.'
            )}
          </p>
          <Loaded state={profile}>{(data) => <ProfileSection key={reload} initial={data} />}</Loaded>
          <ConfirmAction
            method="DELETE"
            path="/api/profile"
            icon={Trash2}
            label="Elimina il profilo"
            onDone={() => {
              dropDraft('profile')
              dropDraft('interview')
              setReload((n) => n + 1)
            }}
            question="Elimino tutte le risposte del profilo. Non si possono recuperare."
            confirm="Sì, elimina"
          />
        </div>
      </Panel>
      <Panel title="Orari di sveglia e pasti">
        <DayTimes />
      </Panel>
      {admin && <CoachNotes />}
      <Panel title="Infortuni">
        <Link className="btn btn-ghost" to="/infortuni">
          <InjuryIcon size={16} aria-hidden="true" />
          Apri gli infortuni
        </Link>
      </Panel>
      {admin && (
        <Panel title="Hevy">
          <HevyActions />
        </Panel>
      )}
      <Panel title="Salute di Apple">
        <AppleHealth />
      </Panel>
      <Panel title="Aspetto">
        <ThemeToggle />
      </Panel>
      <Panel title="Privacy e account">
        <div className="stack">
          {/* A full load: the privacy page is outside the app, readable without a session. */}
          <a className="link" href="/privacy">
            Quali dati tiene Ghisa
          </a>
          <div className="form-actions">
            <LogoutButton />
          </div>
          <DeleteAccount />
        </div>
      </Panel>
      <ResetData />
    </>
  )
}
