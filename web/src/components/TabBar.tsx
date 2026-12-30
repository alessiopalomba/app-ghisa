import { Ellipsis } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ADMIN_SECTIONS, isInMore, isInSection, MORE, TABS } from '../lib/sections'
import { useIsAdmin } from './AuthGate'

/** The bottom bar of the phone, like an iPhone app: four tabs and "Altro", which opens a sheet with the other sections. Hidden on wide screens. */
export function TabBar() {
  const { pathname } = useLocation()
  const admin = useIsAdmin()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <nav className="tabbar" aria-label="Schede principali">
        {TABS.filter((tab) => admin || !ADMIN_SECTIONS.includes(tab.to)).map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}>
            <tab.icon size={24} aria-hidden="true" />
            <span>{tab.label}</span>
          </NavLink>
        ))}
        <button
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
          <div className="sheet" role="dialog" aria-label="Altre sezioni" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            {MORE.map((item) => (
              <NavLink key={item.to} to={item.to} className={isInSection(item, pathname) ? 'active' : ''}>
                <item.icon size={22} aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
