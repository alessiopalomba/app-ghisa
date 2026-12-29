import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { parseNumber, per100, portionOf, shiftDate } from '../lib/nutrition'
import { todayIso } from './InjuryForm'

interface Call { method: string; path: string; body?: string }

const today = todayIso()
const day = { date: today, totals: { kcal: 500, protein: 30, carbs: 60, fat: 30 }, targets: { kcal: 2000, protein: 150, carbs: 200, fat: 20 },
  entries: [{ id: 'e1', date: today, meal: 'BREAKFAST', name: 'Yogurt', grams: 150, kcal: 500, protein: 30, carbs: 60, fat: 30 }] }
const rice = { id: 'f1', name: 'Riso', kcal: 360, protein: 7, carbs: 79, fat: 0.6 }
const saved = { id: 'm1', name: 'Colazione solita', items: [day.entries[0]] }

/** Writes fail while `net.down` is true. */
function mockBackend(routes: Record<string, unknown> = {}) {
  const calls: Call[] = []
  const net = { down: false }
  const all: Record<string, unknown> = {
    [`/api/nutrition/days/${today}`]: day, '/api/nutrition/foods': [rice], '/api/nutrition/saved-meals': [saved], ...routes,
  }
  vi.stubGlobal('fetch', vi.fn((path: string, init?: RequestInit) => {
    calls.push({ method: init?.method ?? 'GET', path, body: init?.body as string | undefined })
    if (init?.method) {
      return net.down ? Promise.reject(new TypeError('offline'))
        : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(day) })
    }
    return path in all
      ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(all[path]) })
      : Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) })
  }))
  return { calls, net, writes: () => calls.filter((c) => c.method !== 'GET') }
}

const open = (path = '/cibo') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

afterEach(() => vi.unstubAllGlobals())

describe('nutrition sums', () => {
  it('scales a food to the grams and a portion back to 100 g', () => {
    expect(portionOf(rice, 80)).toEqual({ name: 'Riso', grams: 80, kcal: 288, protein: 5.6, carbs: 63.2, fat: 0.5 })
    expect(per100({ name: 'x', grams: 50, kcal: 100, protein: 5, carbs: 10, fat: 2 })).toEqual({ name: 'x', kcal: 200, protein: 10, carbs: 20, fat: 4 })
  })
  it('reads the Italian comma and crosses months', () => {
    expect(parseNumber(' 1,5 ')).toBe(1.5)
    expect(parseNumber('')).toBeNull()
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('Cibo', () => {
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
    await screen.findByRole('option', { name: 'Riso' })
    await userEvent.selectOptions(screen.getByLabelText('Alimento'), 'f1')
    await userEvent.type(screen.getByLabelText('Grammi'), '80')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0].path).toMatch(/^\/api\/nutrition\/entries\/[0-9a-f-]{36}$/)
    expect(JSON.parse(writes()[0].body!)).toMatchObject({ date: today, name: 'Riso', grams: 80, kcal: 288 })
  })

  it('keeps what was typed without network, even after leaving, and resends with the same id', async () => {
    const { net, writes } = mockBackend()
    net.down = true
    const first = open()
    await userEvent.type(screen.getByLabelText('Nome'), 'Panino')
    await userEvent.type(screen.getByLabelText('Grammi'), '200')
    for (const [label, value] of [['Calorie', '450'], ['Proteine (g)', '20,5'], ['Carboidrati (g)', '50'], ['Grassi (g)', '15']]) {
      await userEvent.type(screen.getByLabelText(label, { selector: 'input' }), value)
    }
    await userEvent.click(screen.getByLabelText('Salva tra i miei alimenti'))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Il backend non risponde')

    first.unmount()
    open()
    expect(screen.getByLabelText('Nome')).toHaveValue('Panino')
    net.down = false
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(writes()).toHaveLength(3))
    const [failed, entry, food] = writes()
    expect(entry.path).toBe(failed.path)
    expect(JSON.parse(entry.body!)).toMatchObject({ name: 'Panino', protein: 20.5 })
    expect(food.path).toMatch(/^\/api\/nutrition\/foods\//)
    expect(JSON.parse(food.body!)).toMatchObject({ name: 'Panino', kcal: 225 })
    await waitFor(() => expect(screen.getByLabelText('Nome')).toHaveValue(''))
  })

  it('resends a saved meal with the same requestId, and takes a new one the next time', async () => {
    const { net, writes } = mockBackend()
    net.down = true
    open()
    const button = await screen.findByRole('button', { name: /Colazione solita/ })
    await userEvent.click(button)
    await screen.findByText(/Il backend non risponde/)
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
    await userEvent.click(await screen.findByRole('button', { name: 'Salva come pasto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva il pasto' }))
    await waitFor(() => expect(writes()).toHaveLength(2))
    expect(writes()[0]).toMatchObject({ method: 'POST', path: `/api/nutrition/days/${today}/copy-from/${shiftDate(today, -1)}`, body: '{}' })
    expect(writes()[1].path).toMatch(/^\/api\/nutrition\/saved-meals\//)
    expect(JSON.parse(writes()[1].body!)).toEqual({ name: 'Colazione', items: [{ name: 'Yogurt', grams: 150, kcal: 500, protein: 30, carbs: 60, fat: 30 }] })
  })
})

describe('Obiettivo', () => {
  const view = { goal: null, targets: null, missing: ['goal', 'activityFactor', 'sex'], notes: ['Una nota.'] }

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
    expect(JSON.parse(writes()[0].body!)).toEqual({
      goal: 'BULK', activityFactor: 1.55, weightKg: 72.5, manualKcal: null, manualProtein: null, manualFat: null, manualCarbs: null,
    })
  })
})
