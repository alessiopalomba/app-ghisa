import { Copy } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { todayIso } from '../../../shared/format/format'
import { type Day, shiftDate } from '../../../shared/model/nutrition'
import { API, messageOf } from '../api'

export function CopyPrevious({ date }: { date: string }) {
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const copy = () => {
    setBusy(true)
    setMessage(null)
    sendJson<Day>('POST', `${API}/days/${date}/copy-from/${shiftDate(date, -1)}`, {})
      .then((day) =>
        setMessage({
          text: day.entries.length === 0 ? 'Il giorno prima è vuoto: niente da copiare.' : 'Copiato.',
          error: false,
        }),
      )
      .catch((e: unknown) => setMessage({ text: messageOf(e), error: true }))
      .finally(() => setBusy(false))
  }
  return (
    <>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={copy}>
        <Copy size={16} aria-hidden="true" />
        {date === todayIso() ? 'Ripeti ieri' : 'Ripeti il giorno prima'}
      </button>
      {message && (
        <p className={message.error ? 'state state-error' : 'mute'} role="status">
          {message.text}
        </p>
      )}
    </>
  )
}
