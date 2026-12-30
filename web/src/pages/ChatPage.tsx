import { Send, SquarePen } from 'lucide-react'
import { useRef, useState } from 'react'
import { NoteOffer } from '../components/NoteOffer'
import { SaveStatus } from '../components/Save'
import { PageTitle } from '../components/ui'
import { sendJson } from '../lib/api'
import { loadChat, loadChatId, saveChat } from '../lib/chatMemory'
import { useDraft } from '../lib/nutrition'
import type { ChatMessage, ChatReply } from '../lib/types'
import { SavedChats } from './SavedChats'

export const STARTERS = [
  'Come sto andando e cosa dovrei migliorare?',
  "Come riprendo dopo l'infortunio?",
  "Proponimi una settimana di allenamento che tenga conto dell'infortunio.",
  'Quali esercizi sono fermi da troppo?',
]

/** The last 20 messages are all the backend accepts: older ones are dropped from what is sent, not from the screen. */
export function messagesToSend(history: ChatMessage[]): ChatMessage[] {
  return history.slice(-20)
}

export function ChatPage() {
  const [history, setHistory] = useState<ChatMessage[]>(loadChat)
  // The half-written question survives leaving the page.
  const [text, setText] = useDraft('chat', '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)

  const send = (content: string) => {
    const question = content.trim()
    if (!question || busy) return
    const next: ChatMessage[] = [...history, { role: 'user', content: question }]
    setHistory(next)
    saveChat(next)
    setText('')
    setBusy(true)
    setError(null)
    setNote(null)
    sendJson<ChatReply>('POST', '/api/chat', { messages: messagesToSend(next), conversationId: loadChatId() })
      .then((r) => {
        // Saved here, not only in the state: the answer must not be lost if the user went to another page meanwhile.
        const full: ChatMessage[] = [...next, { role: 'assistant', content: r.reply }]
        saveChat(full, r.conversationId ?? null)
        setHistory(full)
        setNote(r.proposedNote ?? null)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => {
        setBusy(false)
        end.current?.scrollIntoView?.({ behavior: 'smooth' })
      })
  }

  return (
    <>
      <PageTitle title="Chiedi a Claude" subtitle="Il tuo coach, con davanti i tuoi dati" />
      <p className="mute fineprint">
        Claude vede profilo, note, piano, allenamenti, schede, misure e infortuni salvati qui, e risponde dal tuo Claude
        Code su questo computer. Non è un medico: per gli infortuni dà indicazioni generali e ti rimanda alla visita.
      </p>
      {history.length === 0 && (
        <div className="chips" role="group" aria-label="Domande di partenza">
          {STARTERS.map((starter) => (
            <button key={starter} type="button" className="chip" onClick={() => send(starter)}>
              {starter}
            </button>
          ))}
        </div>
      )}
      {history.length > 0 && !busy && (
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setHistory([])
            saveChat([])
            setError(null)
            setNote(null)
          }}
        >
          <SquarePen size={16} aria-hidden="true" />
          Nuova conversazione
        </button>
      )}
      {!busy && (
        <SavedChats
          onOpen={(id, messages) => {
            setHistory(messages)
            saveChat(messages, id)
            setError(null)
            setNote(null)
          }}
          onDeleted={(id) => {
            if (id === null || id === loadChatId()) {
              setHistory([])
              saveChat([])
              setNote(null)
            }
          }}
        />
      )}
      <ol className="chat" aria-live="polite">
        {history.map((m, i) => (
          <li key={i} className={`bubble bubble-${m.role}`}>
            <span className="signal-tag">{m.role === 'user' ? 'Tu' : 'Claude'}</span>
            <p>{m.content}</p>
          </li>
        ))}
        {busy && (
          <li className="bubble bubble-assistant" role="status">
            <p>Claude sta pensando… (10-60 secondi)</p>
          </li>
        )}
      </ol>
      <SaveStatus saved={!busy && history.length > 0 && loadChatId() != null && 'La conversazione si salva da sola.'} />
      {note && <NoteOffer key={note} note={note} onClose={() => setNote(null)} />}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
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
            placeholder="Scrivi a Claude…"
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
      <div ref={end} />
    </>
  )
}
