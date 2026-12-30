import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { sectionOf } from '../lib/sections'
import type { ApiState } from '../lib/useApi'

export function PageTitle({ title, subtitle }: { title: ReactNode; subtitle?: string }) {
  const Icon = sectionOf(useLocation().pathname)?.icon
  return (
    <header className="page-title">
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

export function Panel({ title, children, actions }: { title?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="panel">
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

/** Shows the loading and error states of an API call, and the content once the data is there. */
export function Loaded<T>({ state, children }: { state: ApiState<T>; children: (data: T) => ReactNode }) {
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
    return (
      <p className="state state-error" role="alert">
        {state.message}
      </p>
    )
  }
  return <>{children(state.data)}</>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="state">{children}</p>
}
