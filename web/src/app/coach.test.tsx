import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messagesToSend } from '../features/coach/pages/ChatPage'
import { withClaudeEstimate } from '../features/profile/components/AdvicePanel'
import type { Injury, InjuryAdvice } from '../shared/types/types'
import { QUICK_QUESTION } from '../shared/ui/CoachPanel'
import { App } from './App'

const injury = (over: Partial<Injury> = {}): Injury => ({
  id: 'i1',
  bodyArea: 'gamba destra',
  kind: 'MUSCLE',
  description: null,
  currentCondition: 'meglio',
  status: 'ACTIVE',
  muscleGroups: ['hamstrings'],
  startedOn: '2026-12-02',
  estimatedRecoveryDays: null,
  estimateSource: null,
  estimateSetOn: null,
  expectedReturnOn: null,
  daysLeft: null,
  resolvedOn: null,
  ...over,
})

const advice: InjuryAdvice = {
  estimatedDays: 28,
  rationale: 'Stima generale, molto incerta.',
  canResume: 'CAREFULLY',
  returnPlan: ['Cammina', 'Leg curl leggero'],
  avoid: ['Stacco rumeno'],
  warnings: ['Dolore forte'],
  disclaimer: 'Non è una valutazione medica: fatti visitare.',
  costUsd: 0.03,
}

interface Call {
  method: string
  path: string
  body?: string
}

function mockBackend(routes: Record<string, unknown>, posts: Record<string, { status: number; body: unknown }>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', path, body: init?.body as string | undefined })
      if (init?.method) {
        const answer = posts[`${init.method} ${path}`] ?? { status: 404, body: {} }
        return Promise.resolve({
          ok: answer.status < 400,
          status: answer.status,
          json: () => Promise.resolve(answer.body),
        })
      }
      return path in routes
        ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(routes[path]) })
        : Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) })
    }),
  )
  return calls
}

describe('chat helpers', () => {
  it('sends at most the last 20 messages', () => {
    const history = Array.from({ length: 25 }, (_, i) => ({
      role: i % 2 ? ('assistant' as const) : ('user' as const),
      content: String(i),
    }))
    expect(messagesToSend(history)).toHaveLength(20)
    expect(messagesToSend(history)[0].content).toBe('5')
    expect(messagesToSend(history.slice(0, 3))).toHaveLength(3)
  })

  it("saves Claude's estimate with the rest of the injury untouched", () => {
    expect(withClaudeEstimate(injury(), 28)).toEqual({
      bodyArea: 'gamba destra',
      kind: 'MUSCLE',
      description: null,
      currentCondition: 'meglio',
      status: 'ACTIVE',
      muscleGroups: ['hamstrings'],
      startedOn: '2026-12-02',
      estimatedRecoveryDays: 28,
      estimateSource: 'CLAUDE',
    })
  })
})

describe('Chiedi al coach', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends a starter question with the conversation and shows the reply', async () => {
    const calls = mockBackend(
      { '/api/injuries': [{ status: 'ACTIVE' }] },
      { 'POST /api/chat': { status: 200, body: { reply: 'Riposa e ricomincia piano.', costUsd: 0.03 } } },
    )
    render(
      <MemoryRouter initialEntries={['/chiedi']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: /Come riprendo dopo/ }))

    expect(await screen.findByText('Riposa e ricomincia piano.')).toBeInTheDocument()
    const sent = () => calls.filter((c) => c.method !== 'GET')
    expect(JSON.parse(sent()[0].body!)).toEqual({
      messages: [{ role: 'user', content: expect.stringContaining('Come riprendo') }],
      conversationId: null,
    })
    await userEvent.type(screen.getByLabelText('Il tuo messaggio'), 'e il carico?')
    await userEvent.click(screen.getByRole('button', { name: 'Invia' }))
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(JSON.parse(sent()[1].body!).messages.map((m: { role: string }) => m.role)).toEqual([
      'user',
      'assistant',
      'user',
    ])
  })

  it('shows the reason when Claude cannot answer', async () => {
    mockBackend(
      {},
      {
        'POST /api/chat': {
          status: 503,
          body: { message: "Il coach sta già rispondendo a un'altra richiesta: riprova tra poco." },
        },
      },
    )
    render(
      <MemoryRouter initialEntries={['/chiedi']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.type(screen.getByLabelText('Il tuo messaggio'), 'ciao')
    await userEvent.click(screen.getByRole('button', { name: 'Invia' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('già rispondendo')
  })

  it('does not send an empty message', async () => {
    const calls = mockBackend({}, {})
    render(
      <MemoryRouter initialEntries={['/chiedi']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Invia' })).toBeDisabled()
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0)
  })
})

describe('advice on an injury', () => {
  afterEach(() => vi.unstubAllGlobals())

  it("shows the warning first, then the plan, and saves the estimate as Claude's", async () => {
    const calls = mockBackend(
      { '/api/injuries': [injury()] },
      {
        'POST /api/injuries/i1/advice': { status: 200, body: advice },
        'PUT /api/injuries/i1': { status: 200, body: {} },
      },
    )
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: /Chiedi al coach: stima/ }))

    expect(await screen.findByRole('note')).toHaveTextContent('Non è una valutazione medica')
    expect(screen.getByText('Puoi riprendere con cautela')).toBeInTheDocument()
    expect(screen.getByText('Stima del coach, non medica: circa 28 giorni.')).toBeInTheDocument()
    expect(screen.getByText('Leg curl leggero')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salva questa stima (non medica)' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(JSON.parse(calls.find((c) => c.method === 'PUT')!.body!)).toMatchObject({
      estimatedRecoveryDays: 28,
      estimateSource: 'CLAUDE',
    })
  })

  it("never offers to replace the doctor's estimate", async () => {
    mockBackend(
      {
        '/api/injuries': [
          injury({
            estimatedRecoveryDays: 21,
            estimateSource: 'DOCTOR',
            estimateSetOn: '2026-12-02',
            expectedReturnOn: '2026-12-23',
            daysLeft: 3,
          }),
        ],
      },
      { 'POST /api/injuries/i1/advice': { status: 200, body: advice } },
    )
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: /Chiedi al coach: stima/ }))

    expect(await screen.findByText(/Resta valida quella del medico \(21 giorni dal 2 dic 2026\)/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Salva questa stima/ })).not.toBeInTheDocument()
  })

  it('has no advice button for a resolved injury', async () => {
    mockBackend({ '/api/injuries': [injury({ status: 'RESOLVED', resolvedOn: '2026-12-20' })] }, {})
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByText('gamba destra')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Chiedi al coach/ })).not.toBeInTheDocument()
  })

  it('shows the failure message and lets the user try again', async () => {
    mockBackend(
      { '/api/injuries': [injury()] },
      {
        'POST /api/injuries/i1/advice': {
          status: 503,
          body: { message: 'Il coach non ha risposto in tempo: riprova.' },
        },
      },
    )
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: /Chiedi al coach: stima/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('in tempo')
    expect(screen.getByRole('button', { name: /Chiedi al coach: stima/ })).toBeEnabled()
  })
})

describe('the quick tip on Riepilogo', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks the fixed question and shows the answer', async () => {
    const calls = mockBackend(
      { '/api/summary': { today: '2026-12-23', lastWorkoutOn: null, daysSinceLastWorkout: null, signals: [] } },
      { 'POST /api/chat': { status: 200, body: { reply: '1) Cammina\n2) Mobilità', costUsd: 0.03 } } },
    )
    render(
      <MemoryRouter initialEntries={['/panoramica']}>
        <App />
      </MemoryRouter>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Cosa devo migliorare questa settimana?' }))

    expect(await screen.findByText(/1\) Cammina/)).toBeInTheDocument()
    expect(JSON.parse(calls.find((c) => c.method === 'POST')!.body!).messages[0].content).toBe(QUICK_QUESTION)
    expect(screen.getByRole('link', { name: 'Continua nella chat' })).toHaveAttribute('href', '/chiedi')
  })
})
