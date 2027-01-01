import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import type { Injury, Summary } from '../../../shared/types/types'
import { buildInput } from '../components/InjuryForm'
import { estimateLine } from './InjuriesPage'

const injury = (over: Partial<Injury> = {}): Injury => ({
  id: 'i1',
  bodyArea: 'spalla destra',
  kind: 'TENDON',
  description: null,
  currentCondition: 'dolore sopra la testa',
  status: 'ACTIVE',
  muscleGroups: ['shoulders'],
  startedOn: '2026-12-01',
  estimatedRecoveryDays: 21,
  estimateSource: 'DOCTOR',
  estimateSetOn: '2026-12-02',
  expectedReturnOn: '2026-12-23',
  daysLeft: 5,
  resolvedOn: null,
  ...over,
})

const form = (over: Partial<Parameters<typeof buildInput>[0]> = {}) => ({
  bodyArea: ' spalla ',
  kind: 'MUSCLE' as const,
  status: 'ACTIVE' as const,
  muscleGroups: ['shoulders'],
  description: ' ',
  currentCondition: 'bene',
  startedOn: '2026-12-01',
  days: '',
  ...over,
})

describe('what the injury form sends', () => {
  it('trims the text, sends blanks as null and no source without days', () => {
    expect(buildInput(form(), null)).toEqual({
      bodyArea: 'spalla',
      kind: 'MUSCLE',
      status: 'ACTIVE',
      muscleGroups: ['shoulders'],
      description: null,
      currentCondition: 'bene',
      startedOn: '2026-12-01',
      estimatedRecoveryDays: null,
      estimateSource: null,
    })
  })

  it("counts a number typed by hand as the doctor's estimate", () => {
    expect(buildInput(form({ days: '14' }), null)).toMatchObject({
      estimatedRecoveryDays: 14,
      estimateSource: 'DOCTOR',
    })
    expect(
      buildInput(form({ days: '30' }), injury({ estimateSource: 'CLAUDE', estimatedRecoveryDays: 14 })),
    ).toMatchObject({ estimatedRecoveryDays: 30, estimateSource: 'DOCTOR' })
  })

  it('keeps an untouched estimate with its source', () => {
    expect(
      buildInput(form({ days: '14' }), injury({ estimateSource: 'CLAUDE', estimatedRecoveryDays: 14 })),
    ).toMatchObject({ estimatedRecoveryDays: 14, estimateSource: 'CLAUDE' })
  })
})

describe('estimateLine', () => {
  it('says who estimated and when the user is back', () => {
    expect(estimateLine(injury())).toBe(
      'Stima del medico: 21 giorni dal 2 dic 2026, rientro previsto il 23 dic 2026 (tra 5 giorni)',
    )
  })
  it("labels Claude's estimate as not medical", () => {
    expect(estimateLine(injury({ estimateSource: 'CLAUDE' }))).toContain('Stima di Claude, non medica')
  })
  it('sends the user back to the doctor when the date has passed', () => {
    expect(estimateLine(injury({ daysLeft: -3 }))).toContain('data passata da 3 giorni: fai il punto con il medico')
  })
  it('says so when there is no estimate', () => {
    expect(
      estimateLine(
        injury({
          estimatedRecoveryDays: null,
          estimateSource: null,
          expectedReturnOn: null,
          daysLeft: null,
          estimateSetOn: null,
        }),
      ),
    ).toBe('Nessuna stima dei tempi: chiedila al medico.')
  })
})

interface Call {
  method: string
  path: string
  body?: string
}

function mockBackend(
  routes: Record<string, unknown>,
  post: { status: number; body?: unknown } = { status: 201, body: {} },
) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', path, body: init?.body as string | undefined })
      if (init?.method) {
        return Promise.resolve({ ok: post.status < 400, status: post.status, json: () => Promise.resolve(post.body) })
      }
      return path in routes
        ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(routes[path]) })
        : Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) })
    }),
  )
  return calls
}

describe('Oggi and Infortuni pages', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the entry summary with links to the exercise and to the injuries', async () => {
    const summary: Summary = {
      today: '2026-12-23',
      lastWorkoutOn: '2026-11-23',
      daysSinceLastWorkout: 30,
      signals: [
        { code: 'INACTIVE', level: 'WARN', title: 'Fermo da 30 giorni', detail: 'Riparti piano.', templateId: null },
        {
          code: 'INJURY',
          level: 'INFO',
          title: 'Infortunio in corso: spalla',
          detail: 'Nessuna stima dei tempi.',
          templateId: null,
        },
        { code: 'PROGRESS', level: 'GOOD', title: 'Squat: +16%', detail: 'Bene.', templateId: 't1' },
      ],
    }
    mockBackend({ '/api/summary': summary })
    render(
      <MemoryRouter initialEntries={['/panoramica']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Fermo da 30 giorni')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Apri l'esercizio" })).toHaveAttribute('href', '/esercizi/t1')
    expect(screen.getByRole('link', { name: 'Apri gli infortuni' })).toHaveAttribute('href', '/infortuni')
  })

  it('shows on Oggi one signal at most, the one to watch, with the way to the others', async () => {
    const signal = (code: string, level: string, title: string) => ({
      code,
      level,
      title,
      detail: '',
      templateId: null,
    })
    mockBackend({
      '/api/summary': {
        today: '2026-12-23',
        lastWorkoutOn: '2026-12-20',
        daysSinceLastWorkout: 3,
        signals: [signal('PROGRESS', 'GOOD', 'Squat: +16%'), signal('INACTIVE', 'WARN', 'Fermo da 30 giorni')],
      },
    })
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByText('Fermo da 30 giorni')).toBeInTheDocument()
    expect(screen.queryByText('Squat: +16%')).toBeNull()
    expect(screen.getByRole('link', { name: 'Vedi tutte (2)' })).toHaveAttribute('href', '/panoramica')
    expect(screen.queryByText('Ultimo allenamento')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cosa devo migliorare questa settimana?' })).toBeNull()
  })

  it('lists open and resolved injuries apart', async () => {
    mockBackend({
      '/api/injuries': [
        injury(),
        injury({ id: 'i2', bodyArea: 'polso', status: 'RESOLVED', resolvedOn: '2026-12-10' }),
      ],
    })
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByText('spalla destra')).toBeInTheDocument()
    expect(screen.getByText('polso')).toBeInTheDocument()
    expect(screen.getByText('In corso', { selector: '.panel-head h2' })).toBeInTheDocument()
    expect(screen.getByText('Risolti', { selector: '.panel-head h2' })).toBeInTheDocument()
    expect(screen.getByText(/risolto il 10 dic 2026/)).toBeInTheDocument()
  })

  it('adds an injury with the fields the user filled, then reloads the list', async () => {
    const calls = mockBackend({ '/api/injuries': [] })
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi un infortunio' }))
    await userEvent.type(screen.getByLabelText('Zona del corpo'), 'ginocchio sinistro')
    await userEvent.click(screen.getByRole('button', { name: 'Spalle' }))
    await userEvent.type(screen.getByLabelText(/^Giorni di recupero previsti/), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi infortunio' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const post = calls.find((c) => c.method === 'POST')!
    expect(post.path).toBe('/api/injuries')
    expect(JSON.parse(post.body!)).toMatchObject({
      bodyArea: 'ginocchio sinistro',
      muscleGroups: ['shoulders'],
      estimatedRecoveryDays: 10,
      estimateSource: 'DOCTOR',
    })
    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/injuries').length).toBeGreaterThanOrEqual(2),
    )
  })

  it('shows why the backend refused and keeps the form open', async () => {
    mockBackend({ '/api/injuries': [] }, { status: 400 })
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi un infortunio' }))
    await userEvent.type(screen.getByLabelText('Zona del corpo'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi infortunio' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Dati non validi')
    expect(screen.getByLabelText('Zona del corpo')).toHaveValue('x')
  })

  it('edits an existing injury with PUT', async () => {
    const calls = mockBackend({ '/api/injuries': [injury()] })
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.click(screen.getByRole('button', { name: /^Salva (l'infortunio|integratore)$/ }))

    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(calls.find((c) => c.method === 'PUT')!.path).toBe('/api/injuries/i1')
  })
})
