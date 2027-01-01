import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { formatDate } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { ChatMessage, Conversation } from '../../../shared/types/types'
import { Empty, Loaded } from '../../../shared/ui/ui'

interface Props {
  onOpen: (id: string, messages: ChatMessage[]) => void
  /** Called with the deleted chat's id, or null when all were deleted. */
  onDeleted: (id: string | null) => void
}

function List({ onOpen, onDeleted }: Props) {
  const chats = useApi<Conversation[]>('/api/conversations')
  const [error, setError] = useState<string | null>(null)
  const open = (id: string) => {
    setError(null)
    fetch(`/api/conversations/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((messages: ChatMessage[]) => onOpen(id, messages))
      .catch(() => setError('Non riesco ad aprire la conversazione: ricarica la pagina.'))
  }
  return (
    <Loaded state={chats}>
      {(list) =>
        list.length === 0 ? (
          <Empty>Nessuna conversazione salvata.</Empty>
        ) : (
          <>
            {error && (
              <p className="state state-error" role="alert">
                {error}
              </p>
            )}
            <ul className="signals">
              {list.map((c) => (
                <li key={c.id} className="signal">
                  <button className="btn btn-ghost" type="button" onClick={() => open(c.id)}>
                    {c.title}
                  </button>
                  <p className="mute fineprint">{formatDate(c.updatedAt.slice(0, 10))}</p>
                  <ConfirmAction
                    method="DELETE"
                    path={`/api/conversations/${c.id}`}
                    icon={Trash2}
                    label="Elimina conversazione"
                    question={`Elimino la conversazione «${c.title}». Non si può recuperare.`}
                    confirm="Sì, elimina"
                    onDone={() => onDeleted(c.id)}
                  />
                </li>
              ))}
            </ul>
            <ConfirmAction
              method="DELETE"
              path="/api/conversations"
              icon={Trash2}
              label="Elimina tutte le conversazioni"
              question="Elimino tutte le conversazioni salvate. Non si possono recuperare."
              confirm="Sì, elimina tutte"
              onDone={() => onDeleted(null)}
            />
          </>
        )
      }
    </Loaded>
  )
}

/** The saved chats, fetched only when the user asks to see them. */
export function SavedChats({ disabled, ...props }: Props & { disabled?: boolean }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="stack">
      <button
        className="btn btn-ghost"
        type="button"
        disabled={disabled}
        aria-expanded={shown && !disabled}
        onClick={() => setShown((s) => !s)}
      >
        Conversazioni salvate
      </button>
      {shown && !disabled && (
        <List
          {...props}
          onOpen={(id, messages) => {
            setShown(false)
            props.onOpen(id, messages)
          }}
        />
      )}
    </div>
  )
}
