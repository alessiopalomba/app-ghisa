import { HeartPulse, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LogoutButton, useIsAdmin } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { DayTimes } from '../components/DayTimes'
import { DeleteAccount } from '../components/DeleteAccount'
import { HevyActions } from '../components/HevyActions'
import { ResetData } from '../components/ResetData'
import { ReadView, reveal, SaveBar, SaveStatus, StaleDraft } from '../components/Save'
import { SetupCard } from '../components/Setup'
import { ThemeToggle } from '../components/ThemeToggle'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { dropDraft, hasDraft, useDraft } from '../lib/nutrition'
import { useUnsaved } from '../lib/unsaved'
import { useApi } from '../lib/useApi'
import { CoachNotes } from './CoachNotes'

export interface Profile {
  goal: string | null
  birthYear: number | null
  sex: 'MALE' | 'FEMALE' | 'OTHER' | null
  heightCm: number | null
  trainingYears: number | null
  daysPerWeek: number | null
  minutesPerSession: number | null
  equipment: string | null
  healthNotes: string | null
  preferences: string | null
}

const TEXTS = [
  { key: 'goal', label: 'Obiettivo', max: 300, hint: 'es. più forza in panca senza fermarmi per la spalla' },
  { key: 'equipment', label: 'Attrezzatura', max: 500, hint: 'es. palestra completa' },
  { key: 'healthNotes', label: 'Salute', max: 1000, hint: 'malattie, farmaci, indicazioni del medico' },
  { key: 'preferences', label: 'Preferenze', max: 1000, hint: 'esercizi che ami o eviti, come ti piace allenarti' },
] as const

const NUMBERS = [
  { key: 'birthYear', label: 'Anno di nascita', min: 1920, max: new Date().getFullYear() - 10 },
  { key: 'heightCm', label: 'Altezza (cm)', min: 100, max: 250 },
  { key: 'trainingYears', label: 'Anni di allenamento', min: 0, max: 80 },
  { key: 'daysPerWeek', label: 'Giorni a settimana', min: 1, max: 7 },
  { key: 'minutesPerSession', label: 'Minuti per seduta', min: 15, max: 300 },
] as const

const SEX = { MALE: 'Uomo', FEMALE: 'Donna', OTHER: 'Altro' } as const

const toForm = (profile: Profile): Record<string, string> =>
  Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value == null ? '' : String(value)]))

const snapshot = (form: Record<string, string>) =>
  JSON.stringify(['sex', ...TEXTS.map((t) => t.key), ...NUMBERS.map((n) => n.key)].map((key) => form[key] ?? ''))

/** The saved profile as text; «Modifica» turns it into the form, saving or «Annulla» turns it back. */
export function ProfileSection({ initial, open = false }: { initial: Profile; open?: boolean }) {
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
  const form = draft?.form ?? stored
  const dirty = snapshot(form) !== base
  const stale = dirty && draft != null && draft.base !== base
  useUnsaved(editing && dirty, saving)
  const close = () => {
    clear()
    setEditing(false)
  }

  if (!editing) {
    return (
      <>
        <SaveStatus saved={done && 'Profilo salvato.'} />
        <ReadView
          onEdit={() => {
            setDone(false)
            setError(null)
            setEditing(true)
          }}
          items={[
            ...NUMBERS.map(({ key, label }) => [label, current[key]?.toString()] as [string, string | undefined]),
            ['Sesso', current.sex && SEX[current.sex]],
            ...TEXTS.map(({ key, label }) => [label, current[key]] as [string, string | null]),
          ]}
        />
      </>
    )
  }
  const set = (key: string, value: string) => {
    setError(null)
    const next = { ...form, [key]: value }
    if (snapshot(next) === base) clear()
    else setDraft({ form: next, base: draft?.base ?? base })
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body = {
      sex: form.sex || null,
      ...Object.fromEntries(TEXTS.map(({ key }) => [key, form[key]?.trim() || null])),
      ...Object.fromEntries(NUMBERS.map(({ key }) => [key, form[key] ? Number(form[key]) : null])),
    } as Profile
    sendJson('PUT', '/api/profile', body)
      .then(() => {
        setSent(body)
        close()
        setDone(true)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  return (
    <form className="form reveal" ref={open ? undefined : reveal} onSubmit={submit}>
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => setDraft({ form, base })} />}
      <div className="food-values">
        {NUMBERS.map(({ key, label, min, max }) => (
          <label className="field" key={key}>
            {label}
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              value={form[key] ?? ''}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}
        <label className="field">
          Sesso
          <select className="input" value={form.sex ?? ''} onChange={(e) => set('sex', e.target.value)}>
            <option value="">Non indicato</option>
            {Object.entries(SEX).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {TEXTS.map(({ key, label, max, hint }) => (
        <label className="field" key={key}>
          {label}
          <textarea
            className="input"
            rows={2}
            maxLength={max}
            placeholder={hint}
            value={form[key] ?? ''}
            onChange={(e) => set(key, e.target.value)}
          />
        </label>
      ))}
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
      <SetupCard />
      <Panel title="I tuoi dati">
        <div className="stack">
          <p className="mute fineprint">
            Ogni campo è facoltativo.{' '}
            {admin
              ? 'Quello che scrivi viene salvato in Ghisa e inviato a Claude insieme alle tue domande.'
              : 'Quello che scrivi resta in Ghisa e serve per i calcoli sull’alimentazione.'}
          </p>
          <Loaded state={profile}>{(data) => <ProfileSection key={reload} initial={data} />}</Loaded>
          <ConfirmAction
            method="DELETE"
            path="/api/profile"
            icon={Trash2}
            label="Elimina il profilo"
            onDone={() => {
              dropDraft('profile')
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
          <HeartPulse size={16} aria-hidden="true" />
          Apri gli infortuni
        </Link>
      </Panel>
      {admin && (
        <Panel title="Hevy">
          <HevyActions />
        </Panel>
      )}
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
