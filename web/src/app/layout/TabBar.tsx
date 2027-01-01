import { NavLink, useLocation } from 'react-router-dom'
import { isInSection, SECTIONS } from '../../shared/model/sections'

/** The bottom bar of the phone, like an iPhone app. Hidden on wide screens. */
export function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav className="tabbar" aria-label="Schede principali">
      {SECTIONS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          // Its views and sub-pages light it up too.
          className={isInSection(tab, pathname) ? 'active' : ''}
        >
          <tab.icon size={24} aria-hidden="true" />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
