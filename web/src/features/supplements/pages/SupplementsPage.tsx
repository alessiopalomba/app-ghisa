import { MoreHorizontal, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { reveal, SaveBar, SaveStatus } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { invalidateApi, load, useApi } from '../../../shared/hooks/useApi'
import { DECIMAL, hasDraft, parseNumber, useDraft } from '../../../shared/model/nutrition'
import {
  type CatalogEntry,
  type Claim,
  type DoseUnit,
  doseText,
  isDoseUnchecked,
  SUPPLEMENTS,
  type Supplement,
  type SupplementInput,
  UNCHECKED,
  UNITS,
} from '../../../shared/model/supplements'
import { Guidance } from '../../../shared/ui/Guidance'
import { Empty, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')

interface Form {
  catalogKey: string
  name: string
  amount: string
  unit: string
  timing: string
  notes: string
  /** The id of the last attempt, reused only to send the very same thing again. */
  sent?: { content: string; id: string }
  /** Of an edit: the server's data it started from, to notice when they have changed since. */
  base?: string
}
const BLANK: Form = { catalogKey: '', name: '', amount: '', unit: '', timing: '', notes: '' }

const toForm = (s: Supplement): Form => ({
  catalogKey: s.catalogKey ?? '',
  name: s.name,
  amount: s.doseAmount == null ? '' : String(s.doseAmount).replace('.', ','),
  unit: s.doseUnit ?? '',
  timing: s.timing ?? '',
  notes: s.notes ?? '',
})

const contentOf = ({ sent: _sent, base: _base, ...typed }: Form) => JSON.stringify(typed)

/** Adds a supplement, or replaces `saved`. What is typed stays on the phone until the server has it. */
function SupplementForm({
  saved,
  catalog,
  onDone,
}: {
  saved?: Supplement
  catalog: CatalogEntry[]
  onDone?: (saved?: boolean) => void
}) {
  const [form, setForm, clear] = useDraft<Form>(
    saved ? `supplement.${saved.id}` : 'supplement',
    saved ? toForm(saved) : BLANK,
  )
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const current = saved && contentOf(toForm(saved))
  // A draft without `base` that differs from the server counts as outdated too: there is no telling.
  const outdated = current !== undefined && (form.base ?? contentOf(form)) !== current
  const dirty = contentOf(form) !== (current ?? contentOf(BLANK))
  // In the guide «Salta per ora» looks like giving up: it asks. Elsewhere the draft waits in silence.
  const guided = useLocation().pathname.startsWith('/guida')
  useUnsaved(guided && dirty, busy)
  const set = (over: Partial<Form>) => {
    setMessage(null)
    setForm({ ...form, base: saved && (form.base ?? contentOf(form)), ...over })
  }
  const entry = catalog.find((c) => c.key === form.catalogKey)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const amount = parseNumber(form.amount)
    const fail = (text: string) => setMessage({ text, error: true })
    if ((amount == null) !== (form.unit === ''))
      return fail("Per la dose servono sia la quantità sia l'unità (o nessuna delle due).")
    if (amount != null && !(amount > 0 && amount <= 100000)) return fail('La dose va da più di 0 a 100.000.')
    const body: SupplementInput = {
      name: form.name.trim(),
      catalogKey: form.catalogKey || null,
      doseAmount: amount,
      doseUnit: (form.unit || null) as DoseUnit | null,
      timing: form.timing.trim() || null,
      notes: form.notes.trim() || null,
      active: saved?.active ?? true,
    }
    const content = JSON.stringify(body)
    const id = saved?.id ?? (form.sent?.content === content ? form.sent.id : crypto.randomUUID())
    if (!saved) setForm({ ...form, sent: { content, id } })
    setBusy(true)
    setMessage(null)
    try {
      if (saved) {
        // The server is asked again: the data on screen may be older than a change made elsewhere.
        const latest = (await load<Supplement[]>(SUPPLEMENTS, true)).find((s) => s.id === id)
        if (!latest) return fail('Questo integratore è stato eliminato: non lo salvo.')
        if (contentOf(toForm(latest)) !== (form.base ?? contentOf(form))) {
          invalidateApi() // the list reloads and the form shows the choice
          return
        }
        body.active = latest.active
      }
      const result = await sendJson<Supplement>('PUT', `${SUPPLEMENTS}/${id}`, body)
      clear()
      if (onDone) onDone(true)
      else setMessage({ text: result.warning ?? `«${result.name}» aggiunto.`, error: result.warning != null })
    } catch (e) {
      // A failed read throws the network's own error, not a text for the user.
      fail(e instanceof TypeError ? 'Ghisa non risponde: controlla la connessione e riprova.' : messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form reveal" ref={saved ? reveal : undefined} onSubmit={submit}>
      {/* Locked while saving: what would be typed now would be cleared with the rest. */}
      <fieldset className="form bare" disabled={busy}>
        {outdated && (
          <div className="state state-error dose-warning" role="alert">
            <p>
              L'integratore è cambiato dopo l'inizio di questa bozza. Ora è:{' '}
              {[saved!.name, doseText(saved!), saved!.notes].filter(Boolean).join(', ')}.
            </p>
            <div className="form-actions">
              <button className="btn btn-ghost" type="button" onClick={() => clear()}>
                Usa i dati nuovi
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setForm({ ...form, base: current })}>
                Tieni la mia bozza
              </button>
            </div>
          </div>
        )}
        <label className="field">
          Dal catalogo
          <select
            className="input"
            value={form.catalogKey}
            onChange={(e) => {
              const picked = catalog.find((c) => c.key === e.target.value)
              // The name follows the choice unless the user wrote their own.
              const own = form.name && form.name !== entry?.name
              set({ catalogKey: e.target.value, name: own ? form.name : (picked?.name ?? '') })
            }}
          >
            <option value="">Altro</option>
            {form.catalogKey && !entry && <option value={form.catalogKey}>Voce scelta</option>}
            {catalog.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nome
          <input
            className="input"
            required
            maxLength={200}
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <div className="food-values">
          <label className="field">
            Dose al giorno
            <input
              className="input"
              inputMode="decimal"
              pattern={DECIMAL}
              value={form.amount}
              onChange={(e) => set({ amount: e.target.value })}
            />
          </label>
          <label className="field">
            Unità
            <select className="input" value={form.unit} onChange={(e) => set({ unit: e.target.value })}>
              <option value="">Nessuna</option>
              {Object.entries(UNITS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mute fineprint">La dose è il totale del giorno{entry ? `. Conta: ${entry.measures}` : ''}.</p>
        <label className="field">
          Quando
          <input
            className="input"
            maxLength={200}
            placeholder="a colazione"
            value={form.timing}
            onChange={(e) => set({ timing: e.target.value })}
          />
        </label>
        <label className="field">
          Note
          <textarea
            className="input"
            rows={2}
            maxLength={2000}
            value={form.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </label>
        {message && !message.error && !dirty && <SaveStatus saved={message.text} />}
        <SaveBar dirty={dirty} saving={busy} error={message?.error ? message.text : null}>
          <button className="btn" type="submit" disabled={outdated}>
            {saved ? 'Salva integratore' : 'Aggiungi integratore'}
          </button>
          {(onDone || dirty) && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                clear()
                setMessage(null)
                onDone?.()
              }}
            >
              Annulla
            </button>
          )}
        </SaveBar>
      </fieldset>
    </form>
  )
}

function Item({ supplement, catalog }: { supplement: Supplement; catalog: CatalogEntry[] }) {
  // A change left half written opens again as it was.
  const [editing, setEditing] = useState(() => hasDraft(`supplement.${supplement.id}`))
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const { id, warning, ...input } = supplement
  const toggle = () => {
    setBusy(true)
    setError(null)
    setDone(false)
    sendJson('PUT', `${SUPPLEMENTS}/${id}`, { ...input, active: !input.active })
      .then(() => setDone(true))
      .catch((e: unknown) => setError(messageOf(e)))
      .finally(() => setBusy(false))
  }
  if (editing)
    return (
      <li>
        <SupplementForm
          saved={supplement}
          catalog={catalog}
          onDone={(saved) => {
            setDone(!!saved)
            setEditing(false)
          }}
        />
      </li>
    )
  return (
    <li>
      <span>
        <strong>{input.name}</strong>
        {!input.active && ' (disattivato)'}
        <small className="mute">{doseText(supplement)}</small>
      </span>
      {input.notes && <p className="mute fineprint">{input.notes}</p>}
      {warning && <p className="state state-error dose-warning">{warning}</p>}
      {isDoseUnchecked(supplement, catalog) && <p className="mute fineprint">{UNCHECKED}</p>}
      {!menu ? (
        <button
          className="btn btn-ghost"
          type="button"
          aria-label={`Altre azioni ${input.name}`}
          aria-expanded={false}
          onClick={() => setMenu(true)}
        >
          <MoreHorizontal aria-hidden="true" />
        </button>
      ) : (
        <div className="row-actions">
          <button className="btn btn-ghost" type="button" aria-expanded={true} onClick={() => setMenu(false)}>
            <MoreHorizontal aria-label="Chiudi le azioni" />
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setDone(false)
              setEditing(true)
            }}
          >
            Modifica
          </button>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={toggle}>
            {input.active ? 'Disattiva' : 'Riattiva'}
          </button>
          <ConfirmAction
            method="DELETE"
            path={`${SUPPLEMENTS}/${id}`}
            icon={Trash2}
            label="Elimina integratore"
            confirm="Sì, elimina"
            question={`Elimino «${input.name}» e i giorni in cui l'hai segnato.`}
          />
        </div>
      )}
      <SaveStatus saving={busy} saved={done} error={error} />
    </li>
  )
}

function Claims({ title, claims }: { title: string; claims: Claim[] }) {
  return (
    <>
      <h3>{title}</h3>
      <ul className="plain-list">
        {claims.map((c) => (
          <li key={c.text}>
            {c.text}{' '}
            <a
              className="link source"
              href={c.sourceUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Fonte: ${c.text}`}
            >
              Fonte
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

export function SupplementsPage() {
  const all = useApi<Supplement[]>(SUPPLEMENTS)
  const catalogState = useApi<CatalogEntry[]>(`${SUPPLEMENTS}/catalog`)
  const catalog = catalogState.status === 'ok' ? catalogState.data : []
  // In the guide this page is a step: the form is there without asking.
  const guided = useLocation().pathname.startsWith('/guida')
  const [adding, setAdding] = useState(() => guided || hasDraft('supplement'))
  const [showCatalog, setShowCatalog] = useState(false)
  return (
    <>
      <PageTitle title="Integratori" />
      <Guidance />
      <Panel title="I tuoi">
        <Loaded state={all}>
          {(list) =>
            list.length === 0 ? (
              <Empty>Nessun integratore: aggiungine uno qui sotto.</Empty>
            ) : (
              <ul className="rows supplement-rows">
                {list.map((s) => (
                  <Item key={s.id} supplement={s} catalog={catalog} />
                ))}
              </ul>
            )
          }
        </Loaded>
      </Panel>
      <Panel title="Aggiungi">
        <button className="btn btn-ghost" type="button" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          Nuovo integratore
        </button>
        {adding && <SupplementForm catalog={catalog} />}
      </Panel>
      <Panel title="Catalogo" className="setup-hide">
        <button
          className="btn btn-ghost"
          type="button"
          aria-expanded={showCatalog}
          onClick={() => setShowCatalog(!showCatalog)}
        >
          Mostra dosi e fonti
        </button>
        {showCatalog && (
          <Loaded state={catalogState}>
            {(entries) =>
              entries.map((c) => (
                <details key={c.key}>
                  <summary>{c.name}</summary>
                  <div className="catalog-entry">
                    <Claims title="Dose usuale" claims={[c.usualDose]} />
                    {c.maxDaily ? (
                      <Claims
                        title={`Soglia dell’avviso: ${c.maxDaily.amount.toLocaleString('it-IT')} ${UNITS[c.maxDaily.unit]}`}
                        claims={[c.maxDaily]}
                      />
                    ) : (
                      <p>Nessun massimo giornaliero verificato.</p>
                    )}
                    <Claims title="Prove" claims={c.evidence} />
                    <Claims title="Avvertenze" claims={c.cautions} />
                  </div>
                </details>
              ))
            }
          </Loaded>
        )}
      </Panel>
    </>
  )
}
