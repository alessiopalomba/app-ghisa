import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseTemplate, RoutineEdit, RoutineProposal } from '../../../shared/types/types'
import { ProposeRoutinePage } from './ProposeRoutinePage'

const templates: ExerciseTemplate[] = [
  {
    id: 'tmpl-squat',
    title: 'Squat (Barbell)',
    type: 'weight_reps',
    primaryMuscleGroup: 'quadriceps',
    secondaryMuscleGroups: [],
    equipment: 'barbell',
    custom: false,
    selectable: true,
    aliases: [],
  },
]
const proposal: RoutineProposal = {
  title: 'Rientro',
  rationale: 'Senza stacchi per ora.',
  unmatched: ['Hack Squat'],
  costUsd: 0.05,
  exercises: [
    {
      templateId: 'tmpl-squat',
      title: 'Squat (Barbell)',
      supersetId: null,
      restSeconds: 150,
      notes: ['Carico ridotto'],
      sets: [
        {
          type: 'normal',
          weightKg: 75,
          reps: 8,
          repRangeStart: null,
          repRangeEnd: null,
          distanceMeters: null,
          durationSeconds: null,
          customMetric: null,
        },
      ],
    },
  ],
}
const created: RoutineEdit = {
  id: 'r-9',
  title: 'Rientro',
  updatedAt: '2026-12-23T12:00:00Z',
  exercises: proposal.exercises,
}

interface Call {
  method: string
  url: string
  body: unknown
}
type Answer = { status: number; body: unknown }

function backend(answers: { proposal?: Answer; create?: Answer } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      const answer: Answer =
        url === '/api/exercise-templates'
          ? { status: 200, body: templates }
          : url === '/api/routine-proposals'
            ? (answers.proposal ?? { status: 200, body: proposal })
            : (answers.create ?? { status: 201, body: created })
      return Promise.resolve({
        ok: answer.status < 400,
        status: answer.status,
        json: () => Promise.resolve(answer.body),
      } as Response)
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('ask Claude for a routine', () => {
  it('shows the draft and saves it in Ghisa only when the user says so', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))

    expect(await screen.findByText('Senza stacchi per ora.')).toBeInTheDocument()
    expect(screen.getByText(/Hack Squat/)).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/routine-proposals')?.body).toMatchObject({
      request: expect.stringContaining('infortuni'),
    })
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Rientro')
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Salva scheda' }))

    expect(await screen.findByText(/salvata in Ghisa/)).toBeInTheDocument()
    const put = calls.find((c) => c.method === 'PUT')!
    expect(put.url).toMatch(/^\/api\/own-routines\/[0-9a-f-]{36}$/)
    expect(put.body).toMatchObject({ title: 'Rientro', folder: null })
    expect(put.body).not.toHaveProperty('expectedUpdatedAt')
    expect(calls.some((c) => c.url.startsWith('/api/routines'))).toBe(false)
    expect(screen.queryByLabelText('Nome della scheda')).not.toBeInTheDocument()
  })

  it('lets the user change the draft before creating', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))
    const title = await screen.findByLabelText('Nome della scheda')
    await user.clear(title)
    await user.type(title, 'Mia scheda')
    await user.click(screen.getByRole('button', { name: 'Salva scheda' }))

    await screen.findByText(/salvata in Ghisa/)
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ title: 'Mia scheda' })
  })

  it('says why Claude could not answer', async () => {
    backend({ proposal: { status: 503, body: { message: 'Il coach non ha risposto nel formato atteso: riprova.' } } })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Il coach non ha risposto nel formato atteso: riprova.')
    expect(screen.queryByLabelText('Nome della scheda')).not.toBeInTheDocument()
  })

  it('shows the backend message when the creation is refused and keeps the draft, with no reload offered', async () => {
    backend({ create: { status: 409, body: { message: 'Hai già creato questa scheda poco fa.' } } })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))
    await user.click(await screen.findByRole('button', { name: 'Salva scheda' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Hai già creato questa scheda poco fa.')
    expect(screen.queryByRole('button', { name: /Ricarica la scheda/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Rientro')
  })

  it('a second request replaces the draft', async () => {
    backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))
    const title = await screen.findByLabelText('Nome della scheda')
    await user.type(title, ' modificata')
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: "Chiedi un'altra proposta" }))
    expect(title).toHaveValue('Rientro modificata')
    ask.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: "Chiedi un'altra proposta" }))
    ask.mockRestore()

    await waitFor(() => expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Rientro'))
  })

  it('«Riprova» sends what the form says now', async () => {
    const calls = backend({ proposal: { status: 503, body: { message: 'Il coach non risponde.' } } })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProposeRoutinePage />
      </MemoryRouter>,
    )
    await user.click(screen.getByRole('button', { name: 'Chiedi al coach' }))
    await screen.findByRole('alert')

    await user.clear(screen.getByLabelText('La tua richiesta'))
    await user.type(screen.getByLabelText('La tua richiesta'), 'Solo braccia')
    await user.click(screen.getByRole('button', { name: 'Riprova' }))

    const sent = calls.filter((c) => c.url === '/api/routine-proposals')
    expect(sent.at(-1)?.body).toEqual({ request: 'Solo braccia' })
  })
})
