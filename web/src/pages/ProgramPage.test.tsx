import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseTemplate, ProgramProposal } from '../lib/types'
import { ProgramPage } from './ProgramPage'

const templates: ExerciseTemplate[] = [
  {
    id: 'tmpl-squat',
    title: 'Squat (Barbell)',
    type: 'weight_reps',
    primaryMuscleGroup: 'quadriceps',
    secondaryMuscleGroups: [],
    equipment: 'barbell',
    custom: false,
  },
  {
    id: 'tmpl-bench',
    title: 'Bench Press (Barbell)',
    type: 'weight_reps',
    primaryMuscleGroup: 'chest',
    secondaryMuscleGroups: [],
    equipment: 'barbell',
    custom: false,
  },
]
const exercise = (templateId: string, title: string) => ({
  templateId,
  title,
  supersetId: null,
  restSeconds: 90,
  notes: [],
  sets: [
    {
      type: 'normal',
      weightKg: 60,
      reps: 8,
      repRangeStart: null,
      repRangeEnd: null,
      distanceMeters: null,
      durationSeconds: null,
      customMetric: null,
    },
  ],
})
const program: ProgramProposal = {
  title: 'Tre giorni',
  rationale: 'Gambe e petto separati.',
  costUsd: 0.1,
  days: [
    { name: 'Gambe', exercises: [exercise('tmpl-squat', 'Squat (Barbell)')], unmatched: ['Hack Squat'] },
    { name: 'Petto', exercises: [exercise('tmpl-bench', 'Bench Press (Barbell)')], unmatched: [] },
  ],
}

interface Call {
  method: string
  url: string
  body: unknown
}

/** The fake backend. {@code fail}: titles of the routines that cannot be saved, each refused once. */
function backend(options: { fail?: string[] } = {}) {
  const calls: Call[] = []
  const fail = new Set(options.fail)
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method: init?.method ?? 'GET', url, body })
      let status = 200
      let answer: unknown = templates
      if (url === '/api/program-proposals') answer = program
      else if (url.startsWith('/api/own-routines/')) {
        if (fail.delete(body.title)) {
          status = 500
          answer = { message: 'Non salvata: riprova.' }
        } else answer = { ...body, id: url.split('/').pop(), updatedAt: '' }
      }
      return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return calls
}
const saves = (calls: Call[]) => calls.filter((c) => c.method === 'PUT')

afterEach(() => vi.unstubAllGlobals())

async function askClaude(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))
  await screen.findByText('Gambe e petto separati.')
}

describe('program page', () => {
  it('asks Claude for the chosen number of days and shows one editor per day', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: '4' }))
    await user.type(screen.getByLabelText(/Obiettivo/), 'massa')
    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))

    expect(await screen.findByText('Gambe e petto separati.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({
      daysPerWeek: 4,
      goal: 'massa',
      request: '',
    })
    expect(screen.getByText(/Claude ha proposto 2 giorni invece di 4/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 2 · Petto' })).toBeInTheDocument()
    expect(screen.getByText(/Hack Squat/)).toBeInTheDocument()
    expect(screen.getAllByLabelText('Nome della scheda')[0]).toHaveValue('Giorno 1 – Gambe')
    expect(screen.getByLabelText(/Nome del programma/)).toHaveValue('Tre giorni')
    expect(saves(calls)).toHaveLength(0)
  })

  it('saves every day in Ghisa in the named folder, with the edits', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await askClaude(user)

    await user.clear(screen.getByLabelText(/Nome del programma/))
    await user.type(screen.getByLabelText(/Nome del programma/), 'Rientro')
    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    await user.clear(screen.getAllByLabelText('Nome della scheda')[1])
    await user.type(screen.getAllByLabelText('Nome della scheda')[1], 'Petto e spalle')
    await user.click(screen.getByRole('button', { name: 'Salva 2 schede in Ghisa' }))

    expect(await screen.findByText(/Programma «Rientro» salvato: 2 schede nella stessa cartella/)).toBeInTheDocument()
    expect(saves(calls).map((c) => c.body)).toMatchObject([
      { title: 'Giorno 1 – Gambe', folder: 'Rientro' },
      { title: 'Petto e spalle', folder: 'Rientro' },
    ])
    expect(calls.some((c) => c.url.startsWith('/api/routine'))).toBe(false)
  })

  it('refuses an empty program name', async () => {
    backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await askClaude(user)

    await user.clear(screen.getByLabelText(/Nome del programma/))

    expect(screen.getByRole('button', { name: 'Salva 2 schede in Ghisa' })).toBeDisabled()
  })

  it('keeps the saved days, says why one failed and sends only that one again, with the same id', async () => {
    const calls = backend({ fail: ['Giorno 2 – Petto'] })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await askClaude(user)
    await user.click(screen.getByRole('button', { name: 'Salva 2 schede in Ghisa' }))

    expect(await screen.findByRole('button', { name: 'Riprova le 1 mancanti' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '✓ Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Nome del programma/)).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    expect(screen.getByText('Giorno 2: Non salvata: riprova.', { exact: false })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Riprova le 1 mancanti' }))

    expect(await screen.findByText(/Programma «Tre giorni» salvato: 2 schede/)).toBeInTheDocument()
    expect(saves(calls)).toHaveLength(3)
    expect(saves(calls)[2].url).toBe(saves(calls)[1].url)
  })

  it('says why Claude could not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url === '/api/program-proposals'
            ? ({
                ok: false,
                status: 503,
                json: () => Promise.resolve({ message: 'Claude non ha risposto: riprova.' }),
              } as Response)
            : ({ ok: true, status: 200, json: () => Promise.resolve(templates) } as Response),
        ),
      ),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Chiedi a Claude' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Claude non ha risposto: riprova.')
  })
})

describe('program page for a phase of the plan', () => {
  const plan = {
    id: 'p-1',
    name: 'Anno',
    goal: 'massa',
    daysPerWeek: 5,
    startsOn: '2026-12-01',
    endsOn: '2027-02-01',
    status: 'ACTIVE',
    phases: [
      {
        id: 'f-2',
        position: 0,
        kind: 'ACCUMULATION',
        name: 'Volume',
        weeks: 6,
        notes: null,
        startsOn: '2026-12-01',
        endsOn: '2027-02-01',
        state: 'CURRENT',
        daysLeft: 40,
        routineIds: [],
      },
    ],
  }

  function planBackend(linkStatus = 200) {
    const calls: Call[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method: init?.method ?? 'GET', url, body })
        let status = 200
        let answer: unknown = templates
        if (url === '/api/plans/active') answer = plan
        else if (url === '/api/program-proposals') answer = program
        else if (url.startsWith('/api/own-routines/')) {
          answer = { ...body, id: url.split('/').pop(), updatedAt: '' }
        } else if (url.endsWith('/routines')) {
          status = linkStatus
          answer = {}
        }
        return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
      }),
    )
    return calls
  }

  const open = () =>
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/schede/programma',
            search: '?plan=p-1&phase=f-2',
            state: { brief: 'Schede per la fase «Volume»' },
          },
        ]}
      >
        <ProgramPage />
      </MemoryRouter>,
    )

  it('fills in the plan, names the folder after the phase and links every routine to it', async () => {
    const calls = planBackend()
    const user = userEvent.setup()
    open()

    expect(await screen.findByText(/Schede per la fase «Volume» del piano «Anno»/)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({
      daysPerWeek: 5,
      goal: 'massa',
      request: 'Schede per la fase «Volume»',
    })

    await screen.findByText('Gambe e petto separati.')
    expect(screen.getByLabelText(/Nome del programma/)).toHaveValue('Volume')
    await user.click(screen.getByRole('button', { name: 'Salva 2 schede in Ghisa' }))

    await screen.findByText(/Programma «Volume» salvato/)
    expect(saves(calls)[0].body).toMatchObject({ folder: 'Volume' })
    const links = calls.filter((c) => c.url === '/api/plans/p-1/phases/f-2/routines')
    expect(links.map((c) => c.body)).toEqual(saves(calls).map((c) => ({ routineId: c.url.split('/').pop() })))
  })

  it('says so when the routines are saved but could not be linked to the phase', async () => {
    const calls = planBackend(500)
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Gambe e petto separati.')
    await user.click(screen.getByRole('button', { name: 'Salva 2 schede in Ghisa' }))

    expect(await screen.findByText(/non sono riuscito a collegarla alla fase/)).toBeInTheDocument()
    expect(screen.getByText(/Programma «Volume» salvato/)).toBeInTheDocument()
    const before = calls.filter((c) => c.url.endsWith('/routines')).length
    await user.click(screen.getByRole('button', { name: 'Riprova il collegamento' }))
    await vi.waitFor(() => expect(calls.filter((c) => c.url.endsWith('/routines')).length).toBe(before + 2))
  })
})
