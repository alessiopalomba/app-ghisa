import { Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { PageTitle } from '../components/ui'
import { sendJson } from '../lib/api'
import type { ChatMessage, ChatReply } from '../lib/types'

export const STARTERS = [
  'Come sto andando e cosa dovrei migliorare?',
  'Come riprendo dopo l\'infortunio?',
  'Proponimi una settimana di allenamento che tenga conto dell\'infortunio.',
  'Quali esercizi sono fermi da troppo?',
]

/** The last 20 messages are all the backend accepts: older ones are dropped from what is sent, not from the screen. */
export function messagesToSend(history: ChatMessage[]): ChatMessage[] {
  return history.slice(-20)
}

export function ChatPage() {
  const [history, setHistory] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)

  const send = (content: string) => {
    const question = content.trim()
    if (!question || busy) return
    const next: ChatMessage[] = [...history, { role: 'user', content: question }]
    setHistory(next)
    setText('')
    setBusy(true)
    setError(null)
    sendJson<ChatReply>('POST', '/api/chat', { messages: messagesToSend(next) })
      .then((r) => setHistory([...next, { role: 'assistant', content: r.reply }]))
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
        Claude vede i tuoi allenamenti, le schede, le misure e gli infortuni salvati qui, e risponde dal tuo Claude Code su
        questo computer. Non è un medico: per gli infortuni dà indicazioni generali e ti rimanda alla visita.
      </p>
      {history.length === 0 && (
        <div className="chips" role="group" aria-label="Domande di partenza">
          {STARTERS.map((starter) => (
            <button key={starter} type="button" className="chip" onClick={() => send(starter)}>{starter}</button>
          ))}
        </div>
      )}
      <ol className="chat" aria-live="polite">
        {history.map((m, i) => (
          <li key={i} className={`bubble bubble-${m.role}`}>
            <span className="signal-tag">{m.role === 'user' ? 'Tu' : 'Claude'}</span>
            <p>{m.content}</p>
          </li>
        ))}
        {busy && <li className="bubble bubble-assistant" role="status"><p>Claude sta pensando… (10-60 secondi)</p></li>}
      </ol>
      {error && <p className="state state-error" role="alert">{error}</p>}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(text) }}>
        <label className="sr-only" htmlFor="chat-text">Il tuo messaggio</label>
        <textarea id="chat-text" className="input" rows={2} maxLength={4000} value={text} placeholder="Scrivi a Claude…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text) } }} />
        <button className="btn" type="submit" disabled={busy || !text.trim()}><Send size={16} aria-hidden="true" />Invia</button>
      </form>
      <div ref={end} />
    </>
  )
}
