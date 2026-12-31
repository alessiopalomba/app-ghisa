import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { join, START, split, suggest, toRequest } from '../lib/interview'
import { forgetPersonalData } from '../lib/offlineCopy'
import type { Session } from '../lib/types'
import { Interview } from './Interview'
import type { Profile } from './ProfilePage'

const profile = {
  goal: null,
  birthYear: 1990,
  sex: null,
  heightCm: null,
  trainingYears: null,
  daysPerWeek: null,
  minutesPerSession: null,
  equipment: null,
  healthNotes: 'inventato',
  preferences: null,
  trainingWeekdays: null,
  trainingTime: null,
  allergies: null,
  kitchen: null,
  budget: null,
  foodTastes: null,
} satisfies Profile

const session = (kind: Session['kind'], weekday: number, time: string): Session => ({
  id: `${kind}${weekday}`,
  weekday,
  time,
  kind,
  routineId: null,
  runKind: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
})

function backend(confirm = 204) {
  const data: Record<string, unknown> = {
    '/api/profile': profile,
    '/api/week/schedule': { sessions: [session('RUN', 7, '07:00:00'), session('ROUTINE', 2, '19:00:00')] },
    '/api/nutrition/goal': { goal: null },
    '/api/injuries': [],
  }
  const fetch = vi.fn((path: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'POST'
        ? new Response(null, { status: confirm })
        : new Response(JSON.stringify(data[path.split('?')[0]] ?? {})),
    ),
  )
  vi.stubGlobal('fetch', fetch)
  const writes = () => fetch.mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
  return { writes }
}

const open = () =>
  render(
    <MemoryRouter>
      <Interview />
    </MemoryRouter>,
  )
const tap = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { name })

afterEach(() => vi.unstubAllGlobals())

describe('the suggestions', () => {
  it('leaves the runs out of the training days, and takes three days as normal', () => {
    const run = session('RUN', 7, '07:00:00')
    expect(suggest(profile, [run], null, '2026-01-01').weekdays).toEqual([1, 3, 5])
    expect(suggest(profile, [run], null, '2026-01-01').time).toBe('')
    const both = suggest(profile, [run, session('ROUTINE', 2, '19:00:00')], 'CUT', '2026-01-01')
    expect([both.weekdays, both.time, both.goal.picked]).toEqual([[2], '19:00', ['Perdere grasso']])
  })

  it('splits a saved line into choices and own words, and joins it back', () => {
    const choice = split('più panca, Manubri', ['Manubri'])
    expect(choice).toEqual({ picked: ['Manubri'], other: 'più panca' })
    expect(join(choice)).toBe('Manubri, più panca')
    expect(join(split(null, []))).toBeNull()
  })

  it('keeps the saved answers of the skipped screens', () => {
    const answers = suggest({ ...profile, allergies: 'Uova' }, [], null, '2026-01-01')
    const request = toRequest({ ...profile, allergies: 'Uova' }, { ...answers, minutes: 30 }, { ...START.done })
    expect(request.profile).toEqual({ ...profile, allergies: 'Uova' })
    expect(request.injury).toBeNull()
  })
})

describe('the coach interview', () => {
  it('saves nothing before «Conferma», then everything in one request', async () => {
    const { writes } = backend()
    open()
    await heading('Ciao, sono il tuo coach')
    expect(screen.getByText(/Non sono un medico/)).toBeInTheDocument()
    await tap('Iniziamo')
    await tap('Più forza')
    await tap('Avanti')
    await heading('In quali giorni ti alleni?')
    expect(screen.getByRole('button', { name: 'Martedì' })).toHaveAttribute('aria-pressed', 'true')
    await tap('Avanti')
    await tap('Salta')
    expect(screen.getByRole('button', { name: 'Avanti' })).toBeDisabled()
    await tap('Sì')
    await tap('Spalla')
    await tap('Avanti')
    await tap('Lattosio')
    await tap('Nessuna')
    expect(screen.getByRole('button', { name: 'Lattosio' })).toHaveAttribute('aria-pressed', 'false')
    await tap('Avanti')
    await tap('Forno')
    await tap('Spesa contenuta')
    await tap('Spesa nella media')
    await tap('Avanti')
    await tap('Salta')
    await heading('Ho capito bene?')
    expect(screen.getAllByText('Saltata: non cambio niente')).toHaveLength(2)
    // From the summary a screen is corrected and comes back to it.
    await tap('Modifica: Giorni')
    await tap('Giovedì')
    await tap('Avanti')
    await heading('Ho capito bene?')
    expect(writes()).toHaveLength(0)

    await tap('Conferma')
    await waitFor(() => expect(writes()).toHaveLength(1))
    const [path, init] = writes()[0]
    expect(path).toBe('/api/interview')
    const body = JSON.parse(String(init!.body))
    expect(body.profile).toMatchObject({
      goal: 'Più forza',
      trainingWeekdays: [2, 4],
      daysPerWeek: 2,
      trainingTime: '19:00',
      minutesPerSession: null,
      allergies: 'Nessuna',
      kitchen: 'Forno',
      budget: 'Spesa nella media',
      healthNotes: 'inventato',
    })
    expect(body.injury).toMatchObject({ bodyArea: 'Spalla', status: 'ACTIVE' })
    await waitFor(() => expect(localStorage.getItem('ghisa.draft.interview')).toBeNull())
  })

  it('keeps what was typed across a reload, until the data are cleared', async () => {
    backend()
    const first = open()
    await heading('Ciao, sono il tuo coach')
    await tap('Iniziamo')
    await userEvent.type(screen.getByRole('textbox', { name: 'Con parole tue' }), 'correre meglio')
    first.unmount()

    const second = open()
    expect(await screen.findByRole('textbox', { name: 'Con parole tue' })).toHaveValue('correre meglio')
    await tap('Indietro')
    await tap('Iniziamo')
    expect(screen.getByRole('textbox', { name: 'Con parole tue' })).toHaveValue('correre meglio')
    second.unmount()

    forgetPersonalData()
    open()
    await heading('Ciao, sono il tuo coach')
  })

  it('keeps the answers when the confirm fails', async () => {
    localStorage.setItem('ghisa.draft.interview', JSON.stringify({ ...START, at: 8 }))
    backend(500)
    open()
    await heading('Ho capito bene?')
    await tap('Conferma')
    expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato.')
    expect(localStorage.getItem('ghisa.draft.interview')).not.toBeNull()
  })
})
