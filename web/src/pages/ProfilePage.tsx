import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useIsAdmin } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { DeleteAccount } from '../components/DeleteAccount'
import { Loaded, PageTitle } from '../components/ui'
import { sendJson } from '../lib/api'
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

function ProfileForm({ initial, onSaved }: { initial: Profile; onSaved: () => void }) {
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, value == null ? '' : String(value)])),
  )
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (key: string, value: string) => {
    setMessage(null)
    setForm((f) => ({ ...f, [key]: value }))
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    const body = {
      sex: form.sex || null,
      ...Object.fromEntries(TEXTS.map(({ key }) => [key, form[key]?.trim() || null])),
      ...Object.fromEntries(NUMBERS.map(({ key }) => [key, form[key] ? Number(form[key]) : null])),
    }
    sendJson('PUT', '/api/profile', body)
      .then(() => {
        setMessage({ text: 'Profilo salvato.', error: false })
        onSaved()
      })
      .catch((e: unknown) => setMessage({ text: e instanceof Error ? e.message : 'Errore sconosciuto', error: true }))
      .finally(() => setSaving(false))
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-row">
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
            <option value="MALE">Uomo</option>
            <option value="FEMALE">Donna</option>
            <option value="OTHER">Altro</option>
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
      {message && (
        <p className={message.error ? 'state state-error' : 'mute'} role="status">
          {message.text}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit" disabled={saving}>
          Salva il profilo
        </button>
      </div>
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
      <p className="mute fineprint">
        Ogni campo è facoltativo.{' '}
        {admin
          ? 'Quello che scrivi viene salvato in Ghisa e inviato a Claude insieme alle tue domande.'
          : 'Quello che scrivi resta in Ghisa e serve per i calcoli sull’alimentazione.'}
      </p>
      <Loaded state={profile}>{(data) => <ProfileForm key={reload} initial={data} onSaved={() => undefined} />}</Loaded>
      {admin && <CoachNotes />}
      <ConfirmAction
        method="DELETE"
        path="/api/profile"
        icon={Trash2}
        label="Cancella il profilo"
        onDone={() => setReload((n) => n + 1)}
        question="Cancello tutte le risposte del profilo. Non si possono recuperare."
        confirm="Sì, cancella"
      />
      <DeleteAccount />
    </>
  )
}
