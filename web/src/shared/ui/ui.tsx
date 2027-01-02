import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { type ApiState, invalidateApi, NOT_FOUND } from '../hooks/useApi'
import { sectionOf } from '../model/sections'

export function PageTitle({ title, subtitle, className }: { title: ReactNode; subtitle?: string; className?: string }) {
  const Icon = sectionOf(useLocation().pathname)?.icon
  return (
    <header className={className ? `page-title ${className}` : 'page-title'}>
      {Icon && (
        <span className="title-icon" aria-hidden="true">
          <Icon size={26} />
        </span>
      )}
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </header>
  )
}

export function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  )
}

export function Panel({
  title,
  children,
  actions,
  className,
}: {
  title?: ReactNode
  children: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <section className={className ? `panel ${className}` : 'panel'}>
      {(title || actions) && (
        <div className="panel-head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export interface ChipOption<T extends string> {
  value: T
  label: string
}

/** A row of pill buttons, one of them active: the filter chips. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="chip"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** The less used actions, one tap away, so a single primary button stays in sight. */
export function Menu({ label, children, compact = false }: { label: string; children: ReactNode; compact?: boolean }) {
  // A summary turned into a button loses the expanded state the browser gives it.
  const [expanded, setExpanded] = useState(false)
  return (
    <details className="more" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary
        {...(compact && { role: 'button', 'aria-expanded': expanded })}
        className={`btn btn-ghost${compact ? ' btn-icon routine-more' : ''}`}
        aria-label={compact ? label : undefined}
      >
        {compact ? <span aria-hidden="true">⋯</span> : label}
        {!compact && <ChevronDown className="chevron" size={16} aria-hidden="true" />}
      </summary>
      <div className="more-items">{children}</div>
    </details>
  )
}

export type Way = { to: string; label: string }

/** What failed, a way to try again and a way back. With a `title` it is the whole page. */
export function ErrorState({
  title,
  message,
  back,
  onRetry = invalidateApi,
}: {
  title?: string
  message: string
  back?: Way
  onRetry?: () => void
}) {
  return (
    <>
      {title && <PageTitle title={title} />}
      <div className="stack failure">
        <p className="state state-error" role="alert">
          {message}
        </p>
        <div className="form-actions">
          <button className={title ? 'btn' : 'btn btn-ghost'} type="button" onClick={onRetry}>
            Riprova
          </button>
          {back && (
            <Link className="btn btn-ghost" to={back.to}>
              {back.label}
            </Link>
          )}
        </div>
      </div>
    </>
  )
}

/** Shows the loading and error states of an API call, and the content once the data is there. */
export function Loaded<T>({
  state,
  children,
  page,
  back,
}: {
  state: ApiState<T>
  children: (data: T) => ReactNode
  /** For a page that is all one thing: the titles when it cannot be read, or is not there. */
  page?: { title: string; notFound: string }
  back?: Way
}) {
  if (state.status === 'loading') {
    return (
      <div className="skeleton" role="status" aria-busy="true">
        <span className="sr-only">Caricamento…</span>
        <div className="skeleton-line skeleton-wide" />
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-short" />
      </div>
    )
  }
  if (state.status === 'error') {
    const missing = state.message === NOT_FOUND
    return (
      <ErrorState
        title={page && (missing ? page.notFound : page.title)}
        message={page && missing ? 'Forse è stato eliminato, o il link è sbagliato.' : state.message}
        back={back}
      />
    )
  }
  return <>{children(state.data)}</>
}

/** Nothing to show: says why, with the button that changes it. */
export function Empty({ children, action }: { children: ReactNode; action?: Way }) {
  if (!action) return <p className="state">{children}</p>
  return (
    <div className="state empty">
      <p>{children}</p>
      <Link className="btn btn-ghost" to={action.to}>
        {action.label}
      </Link>
    </div>
  )
}
