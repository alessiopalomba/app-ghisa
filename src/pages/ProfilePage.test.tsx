import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProfilePage } from './ProfilePage'

const empty = {
  goal: null, birthYear: null, sex: null, heightCm: null, trainingYears: null, daysPerWeek: null,
  minutesPerSession: null, equipment: null, healthNotes: null, preferences: null,
}

afterEach(() => vi.unstubAllGlobals())

describe('ProfilePage', () => {
  it('shows what is saved and sends numbers as numbers and blanks as null', async () => {
    const fetch = vi.fn((_path: string, init?: RequestInit) =>
      Promise.resolve(new Response(init?.body ? String(init.body) : JSON.stringify({ ...empty, goal: 'forza' }))))
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<MemoryRouter><ProfilePage /></MemoryRouter>)

    expect(await screen.findByLabelText('Obiettivo')).toHaveValue('forza')
    await user.type(screen.getByLabelText('Altezza (cm)'), '180')
    await user.click(screen.getByRole('button', { name: 'Salva il profilo' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Profilo salvato.'))
    const put = fetch.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toBe('/api/profile')
    expect(JSON.parse(String(put[1]!.body))).toEqual({ ...empty, goal: 'forza', heightCm: 180 })
  })

  it('empties the form after deleting the profile', async () => {
    let saved: object = { ...empty, goal: 'forza' }
    vi.stubGlobal('fetch', vi.fn((_path: string, init?: RequestInit) => {
      if (init?.method !== 'DELETE') return Promise.resolve(new Response(JSON.stringify(saved)))
      saved = empty
      return Promise.resolve(new Response(null, { status: 204 }))
    }))
    const user = userEvent.setup()
    render(<MemoryRouter><ProfilePage /></MemoryRouter>)
    expect(await screen.findByLabelText('Obiettivo')).toHaveValue('forza')

    await user.click(screen.getByRole('button', { name: 'Cancella il profilo' }))
    await user.click(screen.getByRole('button', { name: 'Sì, cancella' }))

    await waitFor(() => expect(screen.getByLabelText('Obiettivo')).toHaveValue(''))
  })
})
