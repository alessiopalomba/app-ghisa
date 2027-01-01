import { Send, SquarePen } from 'lucide-react'
import { useRef, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { useApi } from '../../../shared/hooks/useApi'
import { useDraft } from '../../../shared/model/nutrition'
import type { ChatMessage, ChatReply, Injury } from '../../../shared/types/types'
import { PageTitle } from '../../../shared/ui/ui'
import { NoteOffer } from '../components/NoteOffer'
import { SavedChats } from '../components/SavedChats'
import { loadChat, loadChatId, saveChat } from '../model/chatMemory'

export const STARTERS = [
  'Come sto andando e cosa dovrei migliorare?',
  'Quali esercizi sono fermi da troppo?',
  'Proponimi una settimana di allenamento.',
]
/** Added only while an injury is open: else they would talk about one the user does not have. */
export const INJURY_STARTERS = [
  "Come riprendo dopo l'infortunio?",
  "Proponimi una settimana di allenamento che tenga conto dell'infortunio.",
]

/** The last 20 messages are all the backend accepts: older ones are dropped from what is sent, not from the screen. */
export function messagesToSend(history: ChatMessage[]): ChatMessage[] {
  return history.slice(-20)
}

export function ChatPage() {
  const [history, setHistory] = useState<ChatMessage[]>(loadChat)
  // The half-written question survives leaving the page.
  const [text, setText] = useDraft('chat', '')
  const coach = useCoach()
  const { busy } = coach
  const injuries = useApi<Injury[]>('/api/injuries')
  const injured =
    injuries.status === 'ok' && Array.isArray(injuries.data) && injuries.data.some((i) => i.status !== 'RESOLVED')
  // At the end, so that none moves under the finger when the list arrives.
  const starters = injured ? [...STARTERS, ...INJURY_STARTERS] : STARTERS
  const [note, setNote] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)

  const send = (content: string) => {
    const question = content.trim()
    if (!question || busy) return
    const next: ChatMessage[] = [...history, { role: 'user', content: question }]
    setHistory(next)
    saveChat(next)
    setText('')
    setNote(null)
    const conversationId = loadChatId()
    coach.ask(() =>
      sendJson<ChatReply>('POST', '/api/chat', { messages: messagesToSend(next), conversationId })
        .then((r) => {
          // Saved here, not only in the state: the answer must not be lost if the user went to another page meanwhile.
          const full: ChatMessage[] = [...next, { role: 'assistant', content: r.reply }]
          saveChat(full, r.conversationId ?? null)
          setHistory(full)
          setNote(r.proposedNote ?? null)
        })
        .then(() => end.current?.scrollIntoView?.({ behavior: 'smooth' })),
    )
  }

  return (
    <>
      <PageTitle title="Chiedi al coach" subtitle="Il tuo coach, con davanti i tuoi dati" />
      <p className="mute fineprint">
        Il coach è un servizio esterno: per risponderti riceve profilo, note, piano, allenamenti, schede, misure e
        infortuni salvati qui (
        <a className="link" href="/privacy">
          chi riceve i dati
        </a>
        ). Non è un medico: per gli infortuni dà indicazioni generali e ti rimanda alla visita.
      </p>
      {history.length === 0 && (
        <div className="chips" role="group" aria-label="Domande di partenza">
          {starters.map((starter) => (
            <button key={starter} type="button" className="chip" onClick={() => send(starter)}>
              {starter}
            </button>
          ))}
        </div>
      )}
      {history.length > 0 && (
        <button
          className="btn btn-ghost"
          type="button"
          disabled={busy}
          onClick={() => {
            setHistory([])
            saveChat([])
            coach.reset()
            setNote(null)
          }}
        >
          <SquarePen size={16} aria-hidden="true" />
          Nuova conversazione
        </button>
      )}
      <SavedChats
        disabled={busy}
        onOpen={(id, messages) => {
          setHistory(messages)
          saveChat(messages, id)
          coach.reset()
          setNote(null)
        }}
        onDeleted={(id) => {
          if (id === null || id === loadChatId()) {
            setHistory([])
            saveChat([])
            coach.reset()
            setNote(null)
          }
        }}
      />
      <ol className="chat" aria-live="polite">
        {history.map((m, i) => (
          <li key={i} className={`bubble bubble-${m.role}`}>
            <span className="signal-tag">{m.role === 'user' ? 'Tu' : 'Coach'}</span>
            <p>{m.content}</p>
          </li>
        ))}
      </ol>
      {!busy && history.length > 0 && loadChatId() != null && (
        <p className="mute fineprint">La conversazione si salva da sola.</p>
      )}
      {note && <NoteOffer key={note} note={note} onClose={() => setNote(null)} />}
      {/* The failure follows the question, in the page; the wait sits on the input, always in sight. */}
      {coach.error && (
        <CoachWaiting
          coach={coach}
          doing="Il coach sta scrivendo la risposta…"
          // The very bottom of the page: anywhere above it, the input is on top of the failure.
          reveal={() => document.documentElement.scrollTo?.({ top: document.documentElement.scrollHeight })}
        />
      )}
      <div className="chat-dock">
        {busy && <CoachWaiting coach={coach} doing="Il coach sta scrivendo la risposta…" />}
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault()
            send(text)
          }}
        >
          <div className="field chat-field">
            <label htmlFor="chat-text">Il tuo messaggio</label>
            <textarea
              id="chat-text"
              className="input"
              rows={2}
              maxLength={4000}
              value={text}
              placeholder="Scrivi al coach…"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(text)
                }
              }}
            />
          </div>
          <button className="btn" type="submit" disabled={busy || !text.trim()}>
            <Send size={16} aria-hidden="true" />
            Invia
          </button>
        </form>
      </div>
      <div ref={end} />
    </>
  )
}
