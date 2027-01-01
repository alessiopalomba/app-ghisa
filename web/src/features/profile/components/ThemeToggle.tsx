import { Check, Moon } from 'lucide-react'
import { useTheme } from '../model/theme'

export function ThemeToggle() {
  const [theme, toggle] = useTheme()
  const dark = theme === 'dark'
  return (
    <button type="button" className="btn btn-ghost" aria-pressed={dark} onClick={toggle}>
      {dark ? <Check size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
      Tema scuro
    </button>
  )
}
