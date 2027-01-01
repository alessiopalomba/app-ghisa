import { ChevronDown, Trash2 } from 'lucide-react'
import { KINDS, RUN_KINDS, WEEKDAYS } from '../../../shared/model/week'
import type { RunKind, SessionKind } from '../../../shared/types/types'
import type { Choice, Draft } from '../model/weekRules'

export function SessionFields({
  draft,
  choices,
  open,
  added,
  error,
  onToggle,
  onChange,
  onRemove,
}: {
  draft: Draft
  choices: Choice[]
  open: boolean
  /** Just added: says what to do next. */
  added: boolean
  /** What is wrong with this session, after «Salva». */
  error: string | null
  onToggle: () => void
  onChange: (next: Draft) => void
  onRemove: () => void
}) {
  const set = (over: Partial<Draft>) => onChange({ ...draft, ...over })
  const what =
    draft.kind === 'ROUTINE'
      ? (choices.find((c) => c.id === draft.routineId)?.title ?? 'Scheda da scegliere')
      : draft.kind === 'RUN'
        ? `Corsa · ${RUN_KINDS[draft.runKind].toLowerCase()}`
        : KINDS[draft.kind]
  const title = `${draft.weekday === '' ? 'Ogni giorno' : WEEKDAYS[Number(draft.weekday) - 1]} ${draft.time} · ${what}`
  const head = (
    <button type="button" className="week-fold" data-session={draft.id} aria-expanded={open} onClick={onToggle}>
      <span>{title}</span>
      <ChevronDown className="chevron" size={18} aria-hidden="true" />
    </button>
  )
  if (!open)
    return (
      <div className="week-session">
        {head}
        {error && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  return (
    <fieldset className="week-session week-edit" aria-label={title}>
      {head}
      {added && (
        <p className="state state-ok" role="status">
          Aggiunta: controlla giorno e ora, poi Salva.
        </p>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-row">
        <label className="field">
          Giorno
          <select className="input" value={draft.weekday} onChange={(e) => set({ weekday: e.target.value })}>
            <option value="">Tutti i giorni</option>
            {WEEKDAYS.map((day, i) => (
              <option key={day} value={i + 1}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Orario
          <input className="input" type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
        </label>
        <label className="field">
          Cosa
          <select
            className="input"
            value={draft.kind}
            onChange={(e) => {
              const kind = e.target.value as SessionKind
              // On waking, every day: the usual way to use it.
              set(kind === 'MORNING' ? { kind, weekday: '', time: '07:00' } : { kind })
            }}
          >
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {draft.kind === 'ROUTINE' && (
          <label className="field">
            Quale scheda
            <select className="input" value={draft.routineId} onChange={(e) => set({ routineId: e.target.value })}>
              <option value="">Scegli…</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {draft.kind === 'RUN' && (
          <>
            <label className="field">
              Tipo di corsa
              <select
                className="input"
                value={draft.runKind}
                onChange={(e) => set({ runKind: e.target.value as RunKind })}
              >
                {Object.entries(RUN_KINDS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Minuti
              <input
                className="input"
                inputMode="numeric"
                value={draft.minutes}
                onChange={(e) => set({ minutes: e.target.value })}
              />
            </label>
            <label className="field">
              Chilometri
              <input
                className="input"
                inputMode="decimal"
                value={draft.km}
                onChange={(e) => set({ km: e.target.value })}
              />
            </label>
          </>
        )}
        <label className="field">
          Note
          <input
            className="input"
            maxLength={1000}
            value={draft.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </label>
      </div>
      <button className="btn btn-ghost" type="button" onClick={onRemove}>
        <Trash2 size={16} aria-hidden="true" />
        Togli
      </button>
    </fieldset>
  )
}
