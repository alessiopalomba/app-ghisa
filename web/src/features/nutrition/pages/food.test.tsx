import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import { todayIso } from '../../../shared/format/format'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { parseNumber, per100, portionOf, shiftDate } from '../../../shared/model/nutrition'
import { NutritionGoalPage } from './NutritionGoalPage'

interface Call {
  method: string
  path: string
  body?: string
}

const today = todayIso()
const day = {
  date: today,
  totals: { kcal: 500, protein: 30, carbs: 60, fat: 30 },
  targets: { kcal: 2000, protein: 150, carbs: 200, fat: 20 },
  entries: [
    {
      id: 'e1',
      date: today,
      meal: 'BREAKFAST',
      name: 'Yogurt',
      grams: 150,
      kcal: 500,
      protein: 30,
      carbs: 60,
      fat: 30,
    },
  ],
}
const rice = { id: 'f1', name: 'Riso', kcal: 360, protein: 7, carbs: 79, fat: 0.6 }
const saved = { id: 'm1', name: 'Colazione solita', items: [day.entries[0]] }

/** Writes fail while `net.down` is true. */
function mockBackend(routes: Record<string, unknown> = {}) {
  const calls: Call[] = []
  const net = { down: false, foodsDown: false }
  const all: Record<string, unknown> = {
    [`/api/nutrition/days/${today}`]: day,
    '/api/nutrition/foods': [rice],
    '/api/nutrition/saved-meals': [saved],
    [`/api/supplements/days/${today}`]: { date: today, supplements: [] },
    ...routes,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', path, body: init?.body as string | undefined })
      if (init?.method) {
        return net.down || (net.foodsDown && path.includes('/foods/'))
          ? Promise.reject(new TypeError('offline'))
          : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(day) })
      }
      return path in all
        ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(all[path]) })
        : Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) })
    }),
  )
  return { calls, net, writes: () => calls.filter((c) => c.method !== 'GET') }
}

const open = (path = '/cibo') => {
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  const button = screen.queryByRole('button', { name: 'Cerca un alimento' })
  if (button) fireEvent.click(button)
  return result
}

afterEach(() => vi.unstubAllGlobals())

describe('nutrition sums', () => {
  it('scales a food to the grams and a portion back to 100 g', () => {
    expect(portionOf(rice, 80)).toEqual({ name: 'Riso', grams: 80, kcal: 288, protein: 5.6, carbs: 63.2, fat: 0.5 })
    expect(per100({ name: 'x', grams: 50, kcal: 100, protein: 5, carbs: 10, fat: 2 })).toEqual({
      name: 'x',
      kcal: 200,
      protein: 10,
      carbs: 20,
      fat: 4,
    })
  })
  it('reads the Italian comma and crosses months', () => {
    expect(parseNumber(' 1,5 ')).toBe(1.5)
    expect(parseNumber('')).toBeNull()
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('reads the point of the thousands as Italians write it', () => {
    expect(parseNumber('1.200')).toBe(1200)
    expect(parseNumber('1.200,5')).toBe(1200.5)
    expect(parseNumber('1.5')).toBe(1.5)
    expect(parseNumber('0.500')).toBe(0.5)
  })
})

describe('Cibo', () => {
  it('keeps the meal form closed until asked', () => {
    mockBackend()
    render(
      <MemoryRouter initialEntries={['/cibo']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Cerca un alimento' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Cerca un alimento')).not.toBeInTheDocument()
  })

  it('keeps the food search toggle mounted when the form opens', async () => {
    mockBackend()
    render(
      <MemoryRouter initialEntries={['/cibo']}>
        <App />
      </MemoryRouter>,
    )
    const toggle = await screen.findByRole('button', { name: 'Cerca un alimento' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(document.body.contains(toggle)).toBe(true)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the day against the target', async () => {
    mockBackend()
    open()
    expect(await screen.findByText('Restano 1.500 kcal')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Proteine' })).toHaveAttribute('aria-valuetext', '30 / 150 g')
    expect(screen.getByText('150 g, 500 kcal')).toBeInTheDocument()
  })

  it('asks for the previous day with the arrow', async () => {
    const { calls } = mockBackend()
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Giorno precedente' }))
    await waitFor(() => expect(calls.some((c) => c.path === `/api/nutrition/days/${shiftDate(today, -1)}`)).toBe(true))
  })

  it('logs a saved food by its grams', async () => {
    const { writes } = mockBackend()
    open()
    await userEvent.click(await screen.findByRole('button', { name: /^Riso Salvato/ }))
    expect(screen.getByLabelText('Grammi')).toHaveFocus()
    await userEvent.type(screen.getByLabelText('Grammi'), '80')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0].path).toMatch(/^\/api\/nutrition\/entries\/[0-9a-f-]{36}$/)
    expect(JSON.parse(writes()[0].body!)).toMatchObject({ date: today, name: 'Riso', grams: 80, kcal: 288 })
  })

  it('keeps what was typed without network, even after leaving, and resends with the same id', async () => {
    const { net, writes } = mockBackend()
    net.down = true
    const first = open()
    await byHand()
    await userEvent.type(screen.getByLabelText('Nome'), 'Panino')
    await userEvent.type(screen.getByLabelText('Grammi'), '200')
    for (const [label, value] of [
      ['Calorie', '450'],
      ['Proteine (g)', '20,5'],
      ['Carboidrati (g)', '50'],
      ['Grassi (g)', '15'],
    ]) {
      await userEvent.type(screen.getByLabelText(label, { selector: 'input' }), value)
    }
    await userEvent.click(screen.getByLabelText('Salva tra i miei alimenti'))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ghisa non risponde')

    first.unmount()
    open()
    expect(screen.getByLabelText('Nome')).toHaveValue('Panino')
    net.down = false
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))
    await waitFor(() => expect(writes()).toHaveLength(3))
    const [failed, entry, food] = writes()
    expect(entry.path).toBe(failed.path)
    expect(JSON.parse(entry.body!)).toMatchObject({ name: 'Panino', protein: 20.5 })
    expect(food.path).toMatch(/^\/api\/nutrition\/foods\//)
    expect(JSON.parse(food.body!)).toMatchObject({ name: 'Panino', kcal: 225 })
    await waitFor(() => expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument())
  })

  it('resends a saved meal with the same requestId, and takes a new one the next time', async () => {
    const { net, writes } = mockBackend()
    net.down = true
    open()
    const button = await screen.findByRole('button', { name: /^Colazione solita,/ })
    await userEvent.click(button)
    await screen.findByText(/Ghisa non risponde/)
    net.down = false
    await userEvent.click(button)
    await screen.findByText(/aggiunto a/)
    await userEvent.click(button)
    await waitFor(() => expect(writes()).toHaveLength(3))
    const ids = writes().map((c) => JSON.parse(c.body!).requestId)
    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).not.toBe(ids[1])
  })

  it('repeats yesterday and saves a meal', async () => {
    const { writes } = mockBackend()
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Ripeti ieri' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni Colazione' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Salva come pasto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva il pasto' }))
    await waitFor(() => expect(writes()).toHaveLength(2))
    expect(writes()[0]).toMatchObject({
      method: 'POST',
      path: `/api/nutrition/days/${today}/copy-from/${shiftDate(today, -1)}`,
      body: '{}',
    })
    expect(writes()[1].path).toMatch(/^\/api\/nutrition\/saved-meals\//)
    expect(JSON.parse(writes()[1].body!)).toEqual({
      name: 'Colazione',
      items: [{ name: 'Yogurt', grams: 150, kcal: 500, protein: 30, carbs: 60, fat: 30 }],
    })
  })

  it('keeps the meal actions toggle mounted while it opens and closes', async () => {
    mockBackend()
    open()
    const toggle = await screen.findByRole('button', { name: 'Altre azioni Colazione' })
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Chiudi le azioni' })).toBe(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Altre azioni Colazione' })).toBe(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })
})

const byHand = () => userEvent.click(screen.getByRole('button', { name: 'Scrivi i valori a mano' }))
async function fillByHand(name: string) {
  await byHand()
  await userEvent.type(screen.getByLabelText('Nome'), name)
  for (const label of ['Grammi', 'Calorie', 'Proteine (g)', 'Carboidrati (g)', 'Grassi (g)']) {
    await userEvent.type(screen.getByLabelText(label, { selector: 'input' }), '10')
  }
}
const add = () => userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))

describe('Cibo, resending', () => {
  it('does not overwrite a line when something else is typed after a lost answer and a reload', async () => {
    const { net, writes } = mockBackend()
    net.down = true
    const first = open()
    await fillByHand('Panino')
    await add()
    await screen.findByRole('alert')
    first.unmount()
    net.down = false
    open()
    await userEvent.clear(screen.getByLabelText('Nome'))
    await userEvent.type(screen.getByLabelText('Nome'), 'Mela')
    await add()
    await waitFor(() => expect(writes()).toHaveLength(2))
    expect(writes()[1].path).not.toBe(writes()[0].path)
  })

  it('registers the line once when only saving the food fails, and retries just the food', async () => {
    const { net, writes } = mockBackend()
    net.foodsDown = true
    open()
    await fillByHand('Panino')
    await userEvent.click(screen.getByLabelText('Salva tra i miei alimenti'))
    await add()
    expect(await screen.findByRole('alert')).toHaveTextContent('non salvato tra i tuoi alimenti')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    net.foodsDown = false
    await userEvent.click(screen.getByRole('button', { name: 'Salva «Panino» tra i miei alimenti' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Salva «Panino»/ })).not.toBeInTheDocument())
    expect(writes().map((c) => c.path.split('/')[3])).toEqual(['entries', 'foods', 'foods'])
    expect(writes()[2].path).toBe(writes()[1].path)
  })

  it('gives up keeping a food the server refuses, and says where the coach sends things', async () => {
    const { net } = mockBackend()
    net.foodsDown = true
    open()
    expect(screen.getByText(/non consigli medici.*servizio esterno/)).toBeInTheDocument()
    await fillByHand('Panino')
    await userEvent.click(screen.getByLabelText('Salva tra i miei alimenti'))
    await add()
    const retry = await screen.findByRole('button', { name: 'Salva «Panino» tra i miei alimenti' })
    const fake = vi.fn(() => Promise.resolve(new Response('{"message":"Valori non validi."}', { status: 400 })))
    vi.stubGlobal('fetch', fake)
    await userEvent.click(retry)
    expect(await screen.findByText('Valori non validi.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Salva «Panino»/ })).not.toBeInTheDocument()
  })

  it('takes a new requestId when the saved meal has changed since the failed attempt', async () => {
    const routes = { '/api/nutrition/saved-meals': [saved] }
    const { net, writes } = mockBackend(routes)
    net.down = true
    const first = open()
    await userEvent.click(await screen.findByRole('button', { name: /^Colazione solita,/ }))
    await screen.findByText(/Ghisa non risponde/)
    first.unmount()
    clearApiCache()
    net.down = false
    const changed = mockBackend({
      '/api/nutrition/saved-meals': [{ ...saved, items: [{ ...saved.items[0], grams: 200 }] }],
    })
    open()
    await userEvent.click(await screen.findByRole('button', { name: /^Colazione solita,/ }))
    await waitFor(() => expect(changed.writes()).toHaveLength(1))
    expect(JSON.parse(changed.writes()[0].body!).requestId).not.toBe(JSON.parse(writes()[0].body!).requestId)
  })

  it('moves to the new day when the app stays open past midnight', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      vi.setSystemTime(new Date(2026, 2, 1, 23, 59))
      const { calls, writes } = mockBackend()
      open()
      await act(() => vi.advanceTimersByTimeAsync(2 * 60_000))
      expect(calls.some((c) => c.path === '/api/nutrition/days/2026-03-02')).toBe(true)
      expect(screen.getByRole('heading', { name: 'Oggi' })).toBeInTheDocument()
      await userEvent.click(await screen.findByRole('button', { name: /^Colazione solita,/ }))
      await waitFor(() => expect(writes()).toHaveLength(1))
      expect(JSON.parse(writes()[0].body!).date).toBe('2026-03-02')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Obiettivo', () => {
  const view = { goal: null, targets: null, missing: ['goal', 'activityFactor', 'sex'], notes: ['Una nota.'] }

  it('follows the saved data while the form is untouched', async () => {
    const goal = {
      goal: 'CUT',
      activityFactor: 1.55,
      weightKg: 70,
      manualKcal: null,
      manualProtein: null,
      manualFat: null,
      manualCarbs: null,
    }
    mockBackend({ '/api/nutrition/goal': { ...view, goal } })
    const first = open('/cibo/obiettivo')
    expect(await screen.findByText('70')).toBeInTheDocument()
    first.unmount()
    // Changed elsewhere: the page opens with the old answer and then receives the new one.
    mockBackend({ '/api/nutrition/goal': { ...view, goal: { ...goal, weightKg: 68 } } })
    open('/cibo/obiettivo')
    expect(await screen.findByText('68')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Modifica' }))
    expect(screen.getByLabelText('Peso (kg)')).toHaveValue('68')
  })

  it('says what is missing, the notes and that it is not medical advice, and saves', async () => {
    const { writes } = mockBackend({ '/api/nutrition/goal': view })
    open('/cibo/obiettivo')
    expect(await screen.findByText(/Per calcolarli manca: l'obiettivo, quanto ti muovi, il sesso/)).toBeInTheDocument()
    expect(screen.getByText('Una nota.')).toBeInTheDocument()
    expect(screen.getByText(/indicazioni generali, non consigli medici/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Completa il Profilo' })).toHaveAttribute('href', '/profilo')

    await userEvent.click(screen.getByRole('button', { name: 'Massa' }))
    await userEvent.selectOptions(screen.getByLabelText('Quanto ti muovi'), '1.55')
    await userEvent.type(screen.getByLabelText('Peso (kg)'), '72,5')
    await userEvent.click(screen.getByRole('button', { name: "Salva l'obiettivo" }))
    await waitFor(() => expect(writes()).toHaveLength(1))
    await screen.findByText('Obiettivo salvato.')
    expect(localStorage.getItem('ghisa.draft.goal')).toBeNull()
    expect(JSON.parse(writes()[0].body!)).toEqual({
      goal: 'BULK',
      activityFactor: 1.55,
      weightKg: 72.5,
      manualKcal: null,
      manualProtein: null,
      manualFat: null,
      manualCarbs: null,
    })
  })
})

it('asks which wins when the goal changed after a draft was left', async () => {
  localStorage.setItem('ghisa.draft.goal', JSON.stringify({ form: { goal: 'CUT', weightKg: '80' }, base: 'altro' }))
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify({ goal: null, targets: null, missing: [], notes: [] })))),
  )
  render(
    <MemoryRouter>
      <NutritionGoalPage />
    </MemoryRouter>,
  )
  expect(await screen.findByText(/I dati salvati sono cambiati/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: "Salva l'obiettivo" })).toBeDisabled()
})

function goalBackend(goal: unknown, words: string | null, missing: string[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(path === '/api/profile' ? { goal: words } : { goal, targets: null, missing, notes: [] }),
        ),
      ),
    ),
  )
  render(
    <MemoryRouter>
      <NutritionGoalPage />
    </MemoryRouter>,
  )
}

it.each([
  ['Perdere grasso', 'Definizione'],
  ['Più forza, Più massa', 'Massa'],
  ['Stare in forma', 'Mantenimento'],
])('preselects the food goal from «%s» and lets it be changed', async (words, label) => {
  goalBackend(null, words)
  await waitFor(() => expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true'))
  expect(screen.getByText(/Scelto da quello che hai già detto/)).toBeInTheDocument()
  expect(localStorage.getItem('ghisa.draft.goal')).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: label === 'Massa' ? 'Definizione' : 'Massa' }))
  expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByText(/Scelto da quello che hai già detto/)).not.toBeInTheDocument()
})

it('preselects nothing when the words say both, and a saved goal wins over them', async () => {
  goalBackend(null, 'Perdere grasso, Più massa')
  await screen.findByRole('button', { name: "Salva l'obiettivo" })
  expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
  cleanup()
  clearApiCache()
  goalBackend({ goal: 'BULK', activityFactor: 1.55, weightKg: 80 }, 'Perdere grasso')
  expect(await screen.findByText('Massa')).toBeInTheDocument()
  expect(screen.queryByText('Definizione')).not.toBeInTheDocument()
})

it('does not call the goal missing when it is already preselected', async () => {
  goalBackend(null, 'Perdere grasso', ['goal', 'activityFactor'])
  expect(await screen.findByText('Per calcolarli manca: quanto ti muovi.')).toBeInTheDocument()
  cleanup()
  clearApiCache()
  goalBackend(null, 'Perdere grasso', ['goal'])
  expect(await screen.findByText(/Tocca «Salva l'obiettivo» per calcolarli/)).toBeInTheDocument()
})
