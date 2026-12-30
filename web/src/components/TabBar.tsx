import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ADMIN_SECTIONS, isInMore, isInSection, MORE, TABS } from '../lib/sections'
import { useIsAdmin } from './AuthGate'

/** The bottom bar of the phone, like an iPhone app: four tabs and "Altro", which opens a sheet with the other sections. Hidden on wide screens. */
export function TabBar() {
  const { pathname } = useLocation()
  const admin = useIsAdmin()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  const sheet = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const inside = () => [...sheet.current!.querySelectorAll<HTMLElement>('a, button')]
    inside()[0].focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setOpen(false)
      if (e.key !== 'Tab') return
      // The focus goes round inside the sheet.
      const all = inside()
      const from = all.indexOf(document.activeElement as HTMLElement)
      const to = e.shiftKey ? (from <= 0 ? all.length - 1 : from - 1) : (from + 1) % all.length
      e.preventDefault()
      all[to].focus()
    }
    window.addEventListener('keydown', onKey)
    const opener = more.current
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open])

  return (
    <>
      <nav className="tabbar" aria-label="Schede principali">
        {TABS.filter((tab) => admin || !ADMIN_SECTIONS.includes(tab.to)).map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            // Its sub-pages light it up too (/mattino and /corsa belong to «Oggi»).
            className={isInSection(tab, pathname) ? 'active' : ''}
          >
            <tab.icon size={24} aria-hidden="true" />
            <span>{tab.label}</span>
          </NavLink>
        ))}
        <button
          ref={more}
          type="button"
          className={isInMore(pathname) ? 'active' : ''}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Ellipsis size={24} aria-hidden="true" />
          <span>Altro</span>
        </button>
      </nav>
      {open && (
        // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a tap outside closes; the keyboard has Escape
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: only keeps the tap from reaching the backdrop */}
          <div
            ref={sheet}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Altre sezioni"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" aria-hidden="true" />
            {MORE.filter((item) => admin || !ADMIN_SECTIONS.includes(item.to)).map((item) => (
              <NavLink key={item.to} to={item.to} className={isInSection(item, pathname) ? 'active' : ''}>
                <item.icon size={22} aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
            <button className="btn btn-ghost sheet-close" type="button" onClick={() => setOpen(false)}>
              Chiudi
            </button>
          </div>
        </div>
      )}
    </>
  )
}
