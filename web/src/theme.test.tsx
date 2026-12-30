import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { currentTheme } from './lib/theme'

function systemPrefers(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: dark && query.includes('dark'), media: query })),
  )
}

describe('theme', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({ today: '2026-12-23', lastWorkoutOn: null, daysSinceLastWorkout: null, signals: [] }),
        }),
      ),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('follows the system when nothing is saved', () => {
    systemPrefers(true)
    expect(currentTheme()).toBe('dark')
    systemPrefers(false)
    expect(currentTheme()).toBe('light')
  })

  it('has a light fallback when the browser cannot tell', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(currentTheme()).toBe('light')
  })

  it('prefers what the user chose over the system', () => {
    systemPrefers(true)
    window.localStorage.setItem('ghisa-theme', 'light')
    expect(currentTheme()).toBe('light')
  })

  it('ignores a saved value it does not know', () => {
    systemPrefers(true)
    window.localStorage.setItem('ghisa-theme', 'purple')
    expect(currentTheme()).toBe('dark')
  })

  it('flips with the toggle, applies it to the page and remembers it', async () => {
    systemPrefers(false)
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )
    const toggle = screen.getByRole('button', { name: 'Tema scuro' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')

    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('ghisa-theme')).toBe('dark')
    await userEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('ghisa-theme')).toBe('light')
  })

  it('still switches when the browser blocks storage', async () => {
    systemPrefers(false)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Tema scuro' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    vi.restoreAllMocks()
  })
})
