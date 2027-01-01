import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import * as linked from '../../../shared/model/linked'
import type { Session } from '../../../shared/types/types'
import { changes } from '../model/review'
import { WeekReview } from './WeekReview'

const legs: Session = {
  id: 'a',
  weekday: 1,
  time: '18:00:00',
  kind: 'ROUTINE',
  routineId: 'r',
  runKind: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
}
const run: Session = { ...legs, id: 'b', weekday: 3, kind: 'RUN', routineId: null, runKind: 'EASY' }
const proposal = {
  answer: 'Sposta le gambe.',
  schedule: [{ ...legs, weekday: 2 }],
  morning: [{ name: 'Plank', sets: 2, reps: null, seconds: 30 }],
  costUsd: 0,
}
const reply = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) } as Response)

let agenda: unknown[] = []

function server(apply: () => Promise<Response> = () => reply({}), review = () => reply(proposal)) {
  const fetch = vi.fn((path: string, _init?: RequestInit) => {
    if (path.startsWith('/api/coach/review/apply')) return apply()
    if (path.startsWith('/api/coach/review')) return review()
    if (path.startsWith('/api/week/schedule')) return reply({ sessions: [legs, run] })
    if (path.startsWith('/api/week/agenda')) return reply({ items: agenda })
    return reply({ exercises: [] })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const show = () =>
  render(
    <MemoryRouter>
      <WeekReview title={() => 'Gambe'} />
    </MemoryRouter>,
  )
const ask = () => userEvent.click(screen.getByRole('button', { name: 'Chiedi la revisione' }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearApiCache()
  agenda = []
})

describe('changes', () => {
  it('says what is added, changed and removed, day by day', () => {
    const added = { ...run, id: 'c', weekday: null }
    const list = changes([legs, run], [{ ...legs, weekday: 2 }, added], () => 'Gambe')
    expect(list.map((c) => [c.weekday, c.what])).toEqual([
      [null, 'Aggiunta'],
      [2, 'Cambiata'],
      [3, 'Tolta'],
    ])
    expect(list[1].from).toBe('Lunedì 18:00 Gambe')
  })
})

describe('WeekReview', () => {
  it('shows the changes and applies them all with what they were shown against', async () => {
    const fetch = server()
    const follow = vi.spyOn(linked, 'followChange').mockImplementation(() => {})
    show()
    await ask()
    expect(await screen.findByText('Sposta le gambe.')).toBeTruthy()
    expect(screen.getByText(/Plank 2 × 30 s/)).toBeTruthy()
    expect(screen.getByText('Tolta:')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Applica tutto' }))
    expect(await screen.findByText(/Applicato/)).toBeTruthy()
    const sent = fetch.mock.calls.find(([path]) => path.startsWith('/api/coach/review/apply'))
    expect(JSON.parse(String(sent?.[1]?.body)).before).toEqual({ schedule: [legs, run], morning: [] })
    expect(follow).toHaveBeenCalledWith({ kind: 'SCHEDULE', sessions: [legs, run] })
    expect(document.activeElement).not.toBe(document.body)
  })

  it('warns that the moves still to come are cancelled', async () => {
    const later = { date: '2999-01-01', movedFrom: '2998-12-31', session: legs, title: 'Gambe', status: 'PENDING' }
    agenda = [later]
    server()
    show()
    await ask()
    expect(await screen.findByText(/spostamenti futuri/)).toBeTruthy()
  })

  it('says why nothing was applied', async () => {
    server(() => reply({ message: 'I dati sono cambiati.' }, 409))
    show()
    await ask()
    await userEvent.click(await screen.findByRole('button', { name: 'Applica tutto' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'I dati sono cambiati.')
  })

  it('leaves it as it is, without writing', async () => {
    const fetch = server()
    show()
    await ask()
    await userEvent.click(await screen.findByRole('button', { name: 'Lascia così' }))
    expect(screen.queryByText('Sposta le gambe.')).toBeNull()
    expect(fetch.mock.calls.some(([path]) => path.includes('/apply'))).toBe(false)
    expect(document.activeElement).not.toBe(document.body)
  })

  it('says it needs the network, without asking', async () => {
    const fetch = server()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    show()
    await ask()
    expect(await screen.findByText(/Serve la rete per rivedere/)).toBeTruthy()
    // The page reads the agenda by itself: what must not go out is the request to the coach.
    expect(fetch.mock.calls.some(([path]) => path.startsWith('/api/coach/'))).toBe(false)
  })

  it('drops the answer for a page already left', async () => {
    let answer: (r: Response) => void = () => {}
    server(undefined, () => new Promise<Response>((resolve) => (answer = resolve)))
    const view = show()
    await ask()
    view.unmount()
    await act(async () => answer(await reply(proposal)))
    expect(screen.queryByText('Sposta le gambe.')).toBeNull()
  })
})
