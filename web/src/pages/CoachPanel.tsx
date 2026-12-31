import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CoachWaiting, useCoach } from '../components/CoachWaiting'
import { CoachIcon } from '../components/icons'
import { Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import type { ChatReply } from '../lib/types'

export const QUICK_QUESTION =
  'Guardando i miei dati e il mio stato di forma, dammi i 3 consigli più importanti per questa settimana, in un elenco breve.'

/** One tap to ask Claude what matters most this week; the full conversation lives on the chat page. */
export function CoachPanel() {
  const [reply, setReply] = useState<string | null>(null)
  const coach = useCoach()

  const ask = () =>
    coach.ask(() =>
      sendJson<ChatReply>('POST', '/api/chat', { messages: [{ role: 'user', content: QUICK_QUESTION }] }).then((r) =>
        setReply(r.reply),
      ),
    )

  return (
    <>
      <Panel title="Il consiglio di Claude">
        {reply == null && (
          <button className="btn btn-ghost" type="button" disabled={coach.busy} onClick={ask}>
            <CoachIcon size={16} aria-hidden="true" />
            Cosa devo migliorare questa settimana?
          </button>
        )}
        {reply != null && (
          <div className="bubble bubble-assistant">
            <p>{reply}</p>
          </div>
        )}
        <p className="mute fineprint">
          Non è un medico.{' '}
          <Link className="link" to="/chiedi">
            Continua nella chat
          </Link>
        </p>
      </Panel>
      {/* Outside the panel: inside, the sticky box could not leave it, and would end up under the tab bar. */}
      <CoachWaiting coach={coach} doing="Claude sta guardando i tuoi dati…" />
    </>
  )
}
