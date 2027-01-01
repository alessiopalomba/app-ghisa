import { bringIntoView } from '../../../shared/feedback/Save'
import { WEEKDAYS } from '../../../shared/model/week'
import { Panel } from '../../../shared/ui/ui'
import { NAME_CAUSE, NAME_CAUSE_ID, NAME_FIELD } from './ProgramTypes'

export function ProgramCalendarConfirm({
  noPlan,
  weeks,
  calendar,
  weekdays,
  time,
  count,
  planned,
  closing,
  causes,
  saving,
  error,
  change,
  confirm,
  note,
}: {
  noPlan: boolean
  weeks: string
  calendar: boolean
  weekdays: number[]
  time: string
  count: number
  planned: number
  closing: { name: string } | undefined
  causes: string[]
  saving: boolean
  error: string | null
  change: (patch: { weeks?: string; calendar?: boolean; weekdays?: number[]; time?: string }) => void
  confirm: () => void
  note?: string
}) {
  return (
    <Panel title="Calendario e conferma">
      <div className="form">
        {noPlan && (
          <label className="field">
            Quante settimane dura questa fase (da 1 a 12)
            <input
              className="input input-small"
              inputMode="numeric"
              value={weeks}
              onChange={(e) => change({ weeks: e.target.value })}
            />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={calendar} onChange={(e) => change({ calendar: e.target.checked })} />
          Metti le schede in calendario
        </label>
        {calendar && (
          <>
            <div className="field">
              In quali giorni (almeno {count})
              <div className="chips" role="group" aria-label="Giorni in calendario">
                {WEEKDAYS.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    className="chip"
                    aria-label={name}
                    aria-pressed={weekdays.includes(i + 1)}
                    onClick={() =>
                      change({
                        weekdays: weekdays.includes(i + 1) ? weekdays.filter((d) => d !== i + 1) : [...weekdays, i + 1],
                      })
                    }
                  >
                    {name.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              Orario di inizio
              <input className="input" type="time" value={time} onChange={(e) => change({ time: e.target.value })} />
            </label>
            {planned > 0 && (
              <p className="state" role="status">
                Le schede prendono il posto delle sedute di forza ora in calendario ({planned}). Corse e mattina
                restano.
              </p>
            )}
          </>
        )}
        {closing && !calendar && (
          <p className="mute">Giorni e orari restano: le sedute con le vecchie schede passano a quelle nuove.</p>
        )}
        <p className="mute">Le settimane della fase contano dal primo allenamento fatto.</p>
        {causes.map((cause) => (
          <p key={cause} className="state state-error" id={cause === NAME_CAUSE ? NAME_CAUSE_ID : undefined}>
            {cause}
            {cause === NAME_CAUSE && (
              <>
                {' '}
                <button
                  className="link prepare-link"
                  type="button"
                  onClick={() => document.getElementById(NAME_FIELD)?.focus()}
                >
                  Vai al nome
                </button>
              </>
            )}
          </p>
        ))}
        {note && <p className="mute">{note}</p>}
        <div className="form-actions">
          <button className="btn" type="button" disabled={saving || causes.length > 0} onClick={confirm}>
            {saving ? 'Sto salvando…' : `Conferma e ${closing ? 'cambia fase' : `salva ${count} schede`}`}
          </button>
        </div>
        {error && (
          <p className="state state-error into-view" role="alert" tabIndex={-1} ref={bringIntoView}>
            {error}
          </p>
        )}
      </div>
    </Panel>
  )
}
