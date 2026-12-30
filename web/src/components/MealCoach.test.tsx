import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MealBox } from '../lib/types'
import { clearApiCache } from '../lib/useApi'
import { MealCoach } from './MealCoach'
import { MealPrefsSection } from './MealPrefsForm'

let admin = true
vi.mock('./AuthGate', () => ({ useIsAdmin: () => admin }))

const dish = (name: string) => ({
  name,
  ingredients: [
    { name: 'Riso', grams: 80 },
    { name: 'Pollo', grams: 150 },
  ],
  steps: ['Cuoci il riso.', 'Unisci.'],
  kcal: 500,
  protein: 40,
  carbs: 60,
  fat: 8,
})
const ready: MealBox = {
  state: 'READY',
  meal: 'Pranzo',
  date: '2026-06-10',
  time: '13:00:00',
  main: dish('Riso e pollo'),
  quick: dish('Insalata veloce'),
  supplements: [
    {
      taken: false,
      supplement: {
        id: 's1',
        name: 'Creatina',
        catalogKey: null,
        doseAmount: 5,
        doseUnit: 'G',
        timing: null,
        notes: null,
        active: true,
        warning: null,
      },
    },
  ],
  left: { kcal: 900, protein: 50, carbs: 100, fat: 20 },
  eaten: false,
  othersLeft: 5,
  message: null,
}
const none: MealBox = { ...ready, state: 'OUTSIDE', main: null, quick: null, supplements: [], left: null }

/** Each POST of the box takes the next answer; the last one stays. */
function mock(...answers: (MealBox | Error)[]) {
  const posts: { path: string; body: unknown }[] = []
  let at = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      if (init?.method) posts.push({ path, body: JSON.parse(String(init.body)) })
      if (!path.includes('/now'))
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ preferences: null }) })
      const answer = answers[Math.min(at++, answers.length - 1)]
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) })
    }),
  )
  return posts
}

const open = () =>
  render(
    <MemoryRouter>
      <MealCoach />
    </MemoryRouter>,
  )

afterEach(() => {
  admin = true
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  clearApiCache()
})

describe('MealCoach', () => {
  it('shows the dish, what is left and the supplements, and logs it with the corrected values', async () => {
    const posts = mock(ready, { ...ready, eaten: true })
    open()
    expect(await screen.findByRole('heading', { name: 'È ora di Pranzo' })).toBeInTheDocument()
    expect(screen.getByText(/Oggi ti restano 900 kcal/)).toBeInTheDocument()
    expect(screen.getByText(/Creatina \(5 g al giorno\)/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Alternativa veloce' }))
    expect(screen.getByRole('heading', { name: 'Insalata veloce' })).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Calorie'))
    await userEvent.type(screen.getByLabelText('Calorie'), '450,5')
    await userEvent.click(screen.getByRole('button', { name: "L'ho mangiato" }))
    await waitFor(() => expect(posts.map((p) => p.path.split('?')[0])).toContain('/api/meal-coach/eaten'))
    expect(posts.find((p) => p.path.endsWith('/eaten'))!.body).toEqual({
      date: '2026-06-10',
      time: '13:00:00',
      name: 'Insalata veloce',
      grams: 230,
      kcal: 450.5,
      protein: 40,
      carbs: 60,
      fat: 8,
    })
    expect(await screen.findByText(/Segnato nel diario/)).toBeInTheDocument()
  })

  it('asks for another proposal and says why there is none', async () => {
    const posts = mock(ready, { ...ready, othersLeft: 0, message: 'Hai finito le proposte di oggi.' })
    open()
    await userEvent.click(await screen.findByRole('button', { name: /Altra proposta \(5/ }))
    expect(await screen.findByText('Hai finito le proposte di oggi.')).toBeInTheDocument()
    expect(posts[1].body).toEqual({ ask: true, another: true })
    expect(screen.queryByRole('button', { name: /Altra proposta/ })).not.toBeInTheDocument()
  })

  it('waits for a proposal under way and does not repeat a failed one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const posts = mock(
      { ...none, state: 'PENDING' },
      { ...none, state: 'FAILED', message: 'Claude non disponibile.', othersLeft: 2 },
    )
    open()
    expect(await screen.findByText('Sto preparando la proposta…')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(await screen.findByText('Claude non disponibile.')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(posts).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
  })

  it('asks on request, and invites to set the meal times', async () => {
    const posts = mock({ ...none, state: 'ON_REQUEST' }, new TypeError('offline'))
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Cosa mangio?' }))
    expect(await screen.findByText(/Ghisa non risponde/)).toBeInTheDocument()
    expect(posts[1].body).toEqual({ ask: true, another: false })
  })

  it('invites to set the meal times', async () => {
    mock({ ...none, state: 'NO_TIMES' })
    open()
    expect(await screen.findByRole('link', { name: 'Imposta gli orari dei pasti' })).toBeInTheDocument()
  })

  it('asks allergies and time the first time, then looks again', async () => {
    const posts = mock({ ...none, state: 'SETUP' }, ready)
    open()
    await userEvent.type(await screen.findByLabelText(/Allergie/), 'arachidi')
    await userEvent.click(screen.getByRole('button', { name: 'Salva le preferenze' }))
    expect(await screen.findByRole('heading', { name: 'Riso e pollo' })).toBeInTheDocument()
    expect(posts[1].body).toEqual({ allergies: 'arachidi', avoid: '', cookingMinutes: 30, onRequestOnly: false })
  })

  it('says nothing outside a meal and to who is not the administrator', async () => {
    const posts = mock(none)
    const { container, unmount } = open()
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(container).toBeEmptyDOMElement()
    unmount()
    admin = false
    expect(open().container).toBeEmptyDOMElement()
    expect(posts).toHaveLength(1)
  })

  it('shows the saved preferences and edits them behind «Modifica»', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              preferences: { allergies: 'lattosio', avoid: '', cookingMinutes: 20, onRequestOnly: true },
            }),
        }),
      ),
    )
    render(<MealPrefsSection />)
    expect(await screen.findByText('lattosio')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Modifica/ }))
    expect(screen.getByLabelText(/Allergie/)).toHaveValue('lattosio')
  })
})
