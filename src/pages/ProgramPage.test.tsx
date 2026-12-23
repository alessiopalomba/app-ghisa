import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseTemplate, ProgramProposal } from '../lib/types'
import { ProgramPage } from './ProgramPage'

const templates: ExerciseTemplate[] = [
  { id: 'tmpl-squat', title: 'Squat (Barbell)', type: 'weight_reps', primaryMuscleGroup: 'quadriceps', secondaryMuscleGroups: [], equipment: 'barbell', custom: false },
  { id: 'tmpl-bench', title: 'Bench Press (Barbell)', type: 'weight_reps', primaryMuscleGroup: 'chest', secondaryMuscleGroups: [], equipment: 'barbell', custom: false },
]
const exercise = (templateId: string, title: string) => ({
  templateId, title, supersetId: null, restSeconds: 90, notes: [],
  sets: [{ type: 'normal', weightKg: 60, reps: 8, repRangeStart: null, repRangeEnd: null, distanceMeters: null, durationSeconds: null, customMetric: null }],
})
const program: ProgramProposal = {
  title: 'Tre giorni', rationale: 'Gambe e petto separati.', costUsd: 0.1,
  days: [
    { name: 'Gambe', exercises: [exercise('tmpl-squat', 'Squat (Barbell)')], unmatched: ['Hack Squat'] },
    { name: 'Petto', exercises: [exercise('tmpl-bench', 'Bench Press (Barbell)')], unmatched: [] },
  ],
}

interface Call { method: string; url: string; body: unknown }

function backend(createStatus = 201) {
  const calls: Call[] = []
  let n = 0
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method: init?.method ?? 'GET', url, body })
    let status = 200
    let answer: unknown = templates
    if (url === '/api/program-proposals') answer = program
    else if (url === '/api/routines') {
      status = createStatus
      answer = createStatus < 400 ? { id: `r-${++n}`, title: body.title, updatedAt: '', exercises: body.exercises } : { message: 'Hai già creato questa scheda poco fa.' }
    }
    return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
  }))
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('program page', () => {
  it('asks Claude for the chosen number of days and shows one editor per day', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(<MemoryRouter><ProgramPage /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: '4' }))
    await user.type(screen.getByLabelText(/Obiettivo/), 'massa')
    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))

    expect(await screen.findByText('Gambe e petto separati.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({ daysPerWeek: 4, goal: 'massa', request: '' })
    expect(screen.getByText(/Claude ha proposto 2 giorni invece di 4/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 2 · Petto' })).toBeInTheDocument()
    expect(screen.getByText(/Hack Squat/)).toBeInTheDocument()
    expect(screen.getAllByLabelText('Nome della scheda')[0]).toHaveValue('Tre giorni · Gambe')
    expect(calls.some((c) => c.url === '/api/routines')).toBe(false)
  })

  it('creates the days one at a time and marks each one done', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(<MemoryRouter><ProgramPage /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Gambe e petto separati.')
    await user.click(screen.getAllByRole('button', { name: 'Rivedi le modifiche' })[0])
    await user.click(screen.getByRole('button', { name: 'Crea su Hevy' }))

    expect(await screen.findByText(/«Tre giorni · Gambe» creata anche su Hevy/)).toBeInTheDocument()
    expect(calls.filter((c) => c.url === '/api/routines')).toHaveLength(1)
    expect(calls.find((c) => c.url === '/api/routines')?.body).toMatchObject({ title: 'Tre giorni · Gambe' })
    expect(screen.getByRole('button', { name: '✓ Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByText(/Create finora: 1 su 2/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Tre giorni · Petto')
    await user.click(screen.getByRole('button', { name: 'Rivedi le modifiche' }))
    await user.click(screen.getByRole('button', { name: 'Crea su Hevy' }))

    expect(await screen.findByText(/«Tre giorni · Petto» creata anche su Hevy/)).toBeInTheDocument()
    expect(screen.getByText(/Create finora: 2 su 2/)).toBeInTheDocument()
  })

  it('keeps the other days when one creation is refused', async () => {
    backend(409)
    const user = userEvent.setup()
    render(<MemoryRouter><ProgramPage /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Gambe e petto separati.')
    await user.click(screen.getAllByRole('button', { name: 'Rivedi le modifiche' })[0])
    await user.click(screen.getByRole('button', { name: 'Crea su Hevy' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Hai già creato questa scheda poco fa.')
    expect(screen.queryByText(/Create finora/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 1 · Gambe' })).toBeInTheDocument()
  })

  it('says why Claude could not answer', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(url === '/api/program-proposals'
      ? { ok: false, status: 503, json: () => Promise.resolve({ message: 'Claude non ha risposto: riprova.' }) } as Response
      : { ok: true, status: 200, json: () => Promise.resolve(templates) } as Response)))
    const user = userEvent.setup()
    render(<MemoryRouter><ProgramPage /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Claude non ha risposto: riprova.')
  })
})

describe('program page for a phase of the plan', () => {
  const plan = {
    id: 'p-1', name: 'Anno', goal: 'massa', daysPerWeek: 5, startsOn: '2026-12-01', endsOn: '2027-02-01', status: 'ACTIVE',
    phases: [{ id: 'f-2', position: 0, kind: 'ACCUMULATION', name: 'Volume', weeks: 6, notes: null, startsOn: '2026-12-01', endsOn: '2027-02-01',
      state: 'CURRENT', daysLeft: 40, routineIds: [] }],
  }

  function planBackend(linkStatus = 200) {
    const calls: Call[] = []
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method: init?.method ?? 'GET', url, body })
      let status = 200
      let answer: unknown = templates
      if (url === '/api/plans/active') answer = plan
      else if (url === '/api/program-proposals') answer = program
      else if (url === '/api/routines') { status = 201; answer = { id: 'r-77', title: body.title, updatedAt: '', exercises: body.exercises } }
      else if (url.endsWith('/routines')) { status = linkStatus; answer = {} }
      return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
    }))
    return calls
  }

  const open = () => render(
    <MemoryRouter initialEntries={[{ pathname: '/schede/programma', search: '?plan=p-1&phase=f-2', state: { brief: 'Schede per la fase «Volume»' } }]}>
      <ProgramPage />
    </MemoryRouter>)

  it('fills in the plan, names the routines after the phase and links each one to it', async () => {
    const calls = planBackend()
    const user = userEvent.setup()
    open()

    expect(await screen.findByText(/Schede per la fase «Volume» del piano «Anno»/)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({ daysPerWeek: 5, goal: 'massa', request: 'Schede per la fase «Volume»' })

    await screen.findByText('Gambe e petto separati.')
    expect(screen.getAllByLabelText('Nome della scheda')[0]).toHaveValue('Volume · Giorno 1 – Gambe')
    await user.click(screen.getAllByRole('button', { name: 'Rivedi le modifiche' })[0])
    await user.click(screen.getByRole('button', { name: 'Crea su Hevy' }))

    await screen.findByText(/creata anche su Hevy/)
    const link = calls.find((c) => c.url === '/api/plans/p-1/phases/f-2/routines')
    expect(link?.method).toBe('POST')
    expect(link?.body).toEqual({ routineId: 'r-77' })
  })

  it('says so when the routine is on Hevy but could not be linked to the phase', async () => {
    planBackend(500)
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Gambe e petto separati.')
    await user.click(screen.getAllByRole('button', { name: 'Rivedi le modifiche' })[0])
    await user.click(screen.getByRole('button', { name: 'Crea su Hevy' }))

    expect(await screen.findByText(/non sono riuscito a collegarla alla fase/)).toBeInTheDocument()
    expect(screen.getByText(/creata anche su Hevy/)).toBeInTheDocument()
  })
})
