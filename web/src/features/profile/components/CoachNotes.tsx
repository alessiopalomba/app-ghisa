import { Trash2 } from 'lucide-react'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { useApi } from '../../../shared/hooks/useApi'
import type { CoachNote } from '../../../shared/types/types'
import { Empty, Loaded, Panel } from '../../../shared/ui/ui'

/** What the coach remembers: the notes the user accepted in the chat, each of them deletable. */
export function CoachNotes() {
  const notes = useApi<CoachNote[]>('/api/coach-notes')
  return (
    <Panel title="Cose che il coach ricorda">
      <Loaded state={notes}>
        {(list) =>
          list.length === 0 ? (
            <Empty>Ancora niente: te lo proporrà il coach in chat.</Empty>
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
