import { ChevronDown, Copy, KeyRound, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { useApi } from '../../../shared/hooks/useApi'
import type { HealthKey, NewHealthKey } from '../../../shared/types/types'
import { Loaded } from '../../../shared/ui/ui'
// The web image is built from web/ alone: a copy of docs/salute-apple.md, kept equal by a test.
import guide from './salute-apple.md?raw'

/** A value to paste into the Shortcuts app, with its button. */
function CopyRow({ label, value }: { label: string; value: string }) {
  const [said, setSaid] = useState<string | null>(null)
  const copy = () =>
    // No clipboard without https: the text can still be selected by hand.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(value))
      .then(() => setSaid('Copiato.'))
      .catch(() => setSaid('Non riesco a copiare: tieni premuto sul testo e scegli Copia.'))
  return (
    <div className="stack">
      {/* Text and not a field: it is only read, and a tap selects all of it. */}
      <p className="field">
        {label}
        <code className="copy-value">{value}</code>
      </p>
      <button className="btn btn-ghost" type="button" onClick={copy}>
        <Copy size={16} aria-hidden="true" />
        Copia {label.toLowerCase()}
      </button>
      {said && (
        <p className="mute fineprint" role="status">
          {said}
        </p>
      )}
    </div>
  )
}

/** The little Markdown the guide uses: titles, numbered and bulleted lists, paragraphs. */
function Guide({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).filter((b) => b.trim() && !b.startsWith('# '))
  return blocks.map((block): ReactNode => {
    const lines = block.trim().split('\n')
    if (lines[0].startsWith('## ')) return <h3 key={block}>{lines[0].slice(3)}</h3>
    const ordered = /^\d+\. /.test(lines[0])
    if (!ordered && !lines[0].startsWith('- ')) return <p key={block}>{lines.join(' ')}</p>
    const List = ordered ? 'ol' : 'ul'
    return (
      <List key={block}>
        {lines.map((line) => (
          <li key={line}>{line.replace(/^(\d+\.|-) /, '')}</li>
        ))}
      </List>
    )
  })
}

function Key({ createdAt }: { createdAt: string | null | undefined }) {
  // Only here, and only until the page is left: the backend keeps just its fingerprint.
  const [key, setKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const create = () => {
    setBusy(true)
    setError(null)
    sendJson<NewHealthKey>('POST', '/api/health/key', {})
      .then((made) => setKey(made.key))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }
  return (
    <>
      {key ? (
        <>
          <p className="state state-ok" role="status">
            Chiave creata. Copiala adesso: non la vedrai più.
          </p>
          <CopyRow label="La chiave" value={key} />
        </>
      ) : createdAt ? (
        <p>
          Hai una chiave attiva, creata il {new Date(createdAt).toLocaleDateString('it-IT')}. Se ne crei una nuova,
          quella di prima smette di funzionare.
        </p>
      ) : null}
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={create}>
        <KeyRound size={16} aria-hidden="true" />
        {key || createdAt ? 'Crea una chiave nuova' : 'Crea la chiave'}
      </button>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      {(key || createdAt) && (
        <ConfirmAction
          method="DELETE"
          path="/api/health/key"
          icon={Trash2}
          label="Revoca la chiave"
          question="I comandi sull'iPhone smettono di funzionare finché non ne crei un'altra."
          confirm="Sì, revoca"
          onDone={() => setKey(null)}
        />
      )}
    </>
  )
}

/** «Salute di Apple», on Profilo: the key for the iPhone shortcuts and how to build them (ADR 0041). */
export function AppleHealth() {
  const status = useApi<HealthKey>('/api/health/key')
  return (
    <div className="stack">
      <p className="mute">
        Con due comandi rapidi dell'iPhone, peso e sonno arrivano a Ghisa e il coach ne tiene conto; gli allenamenti
        passano in Salute. È spento finché non crei la chiave.
      </p>
      <Loaded state={status}>{(data) => <Key createdAt={data.createdAt} />}</Loaded>
      <CopyRow label="L'indirizzo" value={`${window.location.origin}/api/health-sync`} />
      <details>
        <summary>
          Come si fa, passo per passo
          <ChevronDown className="chevron" size={16} aria-hidden="true" />
        </summary>
        <div className="stack health-guide">
          <Guide text={guide} />
        </div>
      </details>
    </div>
  )
}
