/** The one way the app shows where the data stands: read, unsaved, saving, saved or failed. */
import { Check, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** A form opened by a tap may be far down the page: brought into view, on its first field. As a `ref` of the form. */
export function reveal(form: HTMLElement | null): void {
  form?.scrollIntoView?.({ block: 'start' })
  form?.querySelector<HTMLElement>('input, select, textarea')?.focus({ preventScroll: true })
}

/** A callback ref for what appears after an action: brought on screen and focused (class «into-view», tabIndex -1). */
export function bringIntoView(box: HTMLElement | null): void {
  box?.scrollIntoView?.({ block: 'nearest' })
  box?.focus({ preventScroll: true })
}

export function SaveStatus({
  dirty,
  saving,
  saved,
  error,
  idle,
}: {
  /** Changes not saved yet; a text says it in other words. */
  dirty?: boolean | string
  saving?: boolean
  /** The confirmation after a success; `true` for the plain word. */
  saved?: boolean | string | null
  /** What failed. What was typed stays in the form. */
  error?: string | null
  /** What to say when there is nothing to save. */
  idle?: string | false
}) {
  if (saving)
    return (
      <p className="save-status mute" role="status">
        Salvataggio…
      </p>
    )
  if (error)
    return (
      <p className="state state-error" role="alert">
        {error}
      </p>
    )
  if (dirty)
    return (
      <p className="save-status save-dirty" role="status">
        {dirty === true ? 'Modifiche non salvate' : dirty}
      </p>
    )
  // Over the page, above the tab bar: seen wherever the user has scrolled. It goes by itself.
  if (saved)
    return createPortal(
      <p className="save-status save-done" role="status">
        <Check size={16} aria-hidden="true" />
        {saved === true ? 'Salvato.' : saved}
      </p>,
      document.body,
    )
  if (idle) return <p className="save-status mute">{idle}</p>
  return null
}

/** The status and the buttons of a form, fixed above the tab bar while the form is longer than the screen. */
export function SaveBar({ children, ...status }: { children: ReactNode } & Parameters<typeof SaveStatus>[0]) {
  return (
    <div className="save-bar">
      <SaveStatus {...status} />
      <div className="form-actions">{children}</div>
    </div>
  )
}

/** A draft kept on the phone that started from data since changed: the user says which one wins. */
export function StaleDraft({ onDrop, onKeep }: { onDrop: () => void; onKeep: () => void }) {
  return (
    <div className="state state-error" role="alert">
      <p>I dati salvati sono cambiati dopo l'inizio di questa bozza.</p>
      <div className="form-actions">
        <button className="btn btn-ghost" type="button" onClick={onDrop}>
          Usa i dati salvati
        </button>
        <button className="btn btn-ghost" type="button" onClick={onKeep}>
          Tieni la mia bozza
        </button>
      </div>
    </div>
  )
}

/** Saved data, as text: a field appears only after «Modifica». */
export function ReadView({
  items,
  onEdit,
  label = 'Modifica',
}: {
  items: [string, string | null | undefined][]
  onEdit: () => void
  label?: string
}) {
  return (
    <div className="stack">
      <dl className="read-view">
        {items.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className={value ? undefined : 'mute'}>{value || 'Non indicato'}</dd>
          </div>
        ))}
      </dl>
      <div className="form-actions">
        <button className="btn btn-ghost" type="button" onClick={onEdit}>
          <Pencil size={16} aria-hidden="true" />
          {label}
        </button>
      </div>
    </div>
  )
}
