import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProfilePage } from './ProfilePage'

const empty = {
  goal: null,
  birthYear: null,
  sex: null,
  heightCm: null,
  trainingYears: null,
  daysPerWeek: null,
  minutesPerSession: null,
  equipment: null,
  healthNotes: null,
  preferences: null,
  trainingWeekdays: null,
  trainingTime: null,
  allergies: null,
  kitchen: null,
  budget: null,
  foodTastes: null,
}

afterEach(() => vi.unstubAllGlobals())

describe('ProfilePage', () => {
  it('shows what is saved and sends numbers as numbers and blanks as null', async () => {
    const fetch = vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve(
        new Response(
          path === '/api/coach-notes'
            ? '[]'
            : init?.body
              ? String(init.body)
              : JSON.stringify({ ...empty, goal: 'forza' }),
        ),
      ),
    )
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('forza')).toBeInTheDocument()
    expect(screen.queryByText('Non indicato')).not.toBeInTheDocument()
    expect(screen.getByText('Campi vuoti').nextElementSibling).toHaveTextContent('15')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Modifica' }))
    expect(screen.getByLabelText('Obiettivo')).toHaveValue('forza')
    await user.type(screen.getByLabelText('Altezza (cm)'), '180')
    await user.click(screen.getByRole('button', { name: 'Salva il profilo' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Profilo salvato.'))
    const put = fetch.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toBe('/api/profile')
    expect(JSON.parse(String(put[1]!.body))).toEqual({ ...empty, goal: 'forza', heightCm: 180 })
  })

  it('shows and edits the training days and time', async () => {
    const saved = { ...empty, trainingWeekdays: [1], trainingTime: '18:30:00', daysPerWeek: 1, allergies: 'Uova' }
    const fetch = vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve(
        new Response(path === '/api/coach-notes' ? '[]' : init?.body ? String(init.body) : JSON.stringify(saved)),
      ),
    )
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Lunedì')).toBeInTheDocument()
    expect(screen.getByText('18:30')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Modifica' }))
    await user.click(screen.getByRole('button', { name: 'Giovedì' }))
    await user.click(screen.getByRole('button', { name: 'Salva il profilo' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Profilo salvato.'))
    const put = fetch.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(JSON.parse(String(put[1]!.body))).toMatchObject({
      trainingWeekdays: [1, 4],
      daysPerWeek: 2,
      trainingTime: '18:30',
      allergies: 'Uova',
    })
  })

  it('empties the form after deleting the profile', async () => {
    let saved: object = { ...empty, goal: 'forza' }
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string, init?: RequestInit) => {
        if (path === '/api/coach-notes') return Promise.resolve(new Response('[]'))
        if (init?.method !== 'DELETE') return Promise.resolve(new Response(JSON.stringify(saved)))
        saved = empty
        return Promise.resolve(new Response(null, { status: 204 }))
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )
    expect(await screen.findByText('forza')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Elimina il profilo' }))
    await user.click(screen.getByRole('button', { name: 'Sì, elimina' }))

    await waitFor(() => expect(screen.queryByText('forza')).not.toBeInTheDocument())
  })

  it('lists what the coach remembers and forgets it after asking', async () => {
    let notes = [{ id: 'n1', text: 'spalla delicata', createdAt: '2026-12-01T10:00:00Z' }]
    const fetch = vi.fn((path: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        notes = []
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      return Promise.resolve(new Response(JSON.stringify(path === '/api/coach-notes' ? notes : empty)))
    })
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Dimentica' }))
    await user.click(screen.getByRole('button', { name: 'Sì, dimentica' }))

    expect(await screen.findByText(/Ancora niente/)).toBeInTheDocument()
    expect(fetch.mock.calls.some(([path, init]) => path === '/api/coach-notes/n1' && init?.method === 'DELETE')).toBe(
      true,
    )
  })
})
