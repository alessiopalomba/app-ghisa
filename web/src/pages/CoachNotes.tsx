import { Trash2 } from 'lucide-react'
import { ConfirmAction } from '../components/ConfirmAction'
import { Empty, Loaded, Panel } from '../components/ui'
import type { CoachNote } from '../lib/types'
import { useApi } from '../lib/useApi'

/** What the coach remembers: the notes the user accepted in the chat, each of them deletable. */
export function CoachNotes() {
  const notes = useApi<CoachNote[]>('/api/coach-notes')
  return (
    <Panel title="Cose che il coach ricorda">
      <Loaded state={notes}>
        {(list) =>
          list.length === 0 ? (
            <Empty>Ancora niente: te lo proporrà Claude in chat.</Empty>
          ) : (
            <ul className="signals">
              {list.map((n) => (
                <li key={n.id} className="signal">
                  <p>{n.text}</p>
                  <ConfirmAction
                    method="DELETE"
                    path={`/api/coach-notes/${n.id}`}
                    icon={Trash2}
                    label="Dimentica"
                    question={`Il coach dimentica «${n.text}».`}
                    confirm="Sì, dimentica"
                  />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Panel>
  )
}
