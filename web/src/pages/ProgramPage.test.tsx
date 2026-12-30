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

/** The fake backend. {@code failFrom}: the program answers with that day (0-based) and the next ones not created. */
function backend(options: { failFrom?: number; status?: number } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method: init?.method ?? 'GET', url, body })
      let status = 200
      let answer: unknown = templates
      if (url === '/api/program-proposals') answer = program
      else if (url === '/api/routine-programs') {
        status = options.status ?? 201
        answer =
          status >= 400
            ? { message: 'Le modifiche a Hevy sono spente.' }
            : {
                folderId: 42,
                folderTitle: body.folderTitle,
                results: body.routines.map((r: { title: string; exercises: unknown[] }, k: number) =>
                  options.failFrom !== undefined && k >= options.failFrom
                    ? {
                        routine: null,
                        error:
                          k === options.failFrom
                            ? 'Hevy non ha risposto come previsto: riprova tra poco.'
                            : 'Non provata: una scheda precedente non è stata creata.',
                      }
                    : {
                        routine: {
                          id: `r-${body.folderId ?? 0}-${k + 1}`,
                          title: r.title,
                          updatedAt: '',
                          exercises: r.exercises,
                        },
                        error: null,
                      },
                ),
              }
      }
      return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return calls
}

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
    expect(calls.some((c) => c.url === '/api/routine-programs')).toBe(false)
  })

  it('creates the whole program in one request: the named folder and every day, with the edits', async () => {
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
    await user.click(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' }))

    expect(
      await screen.findByText(/Programma «Rientro» creato su Hevy: 2 schede nella stessa cartella/),
    ).toBeInTheDocument()
    const sent = calls.filter((c) => c.url === '/api/routine-programs')
    expect(sent).toHaveLength(1)
    expect(sent[0].body).toMatchObject({ folderTitle: 'Rientro', folderId: null })
    expect((sent[0].body as { routines: { title: string }[] }).routines.map((r) => r.title)).toEqual([
      'Giorno 1 – Gambe',
      'Petto e spalle',
    ])
    expect(calls.some((c) => c.url === '/api/routines')).toBe(false)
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

    expect(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' })).toBeDisabled()
  })

  it('keeps the created days, says why one failed and retries only the missing ones in the same folder', async () => {
    const calls = backend({ failFrom: 1 })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await askClaude(user)
    await user.click(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' }))

    expect(await screen.findByRole('button', { name: 'Riprova le 1 mancanti' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '✓ Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Nome del programma/)).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Giorno 2: Hevy non ha risposto come previsto')

    await user.click(screen.getByRole('button', { name: 'Riprova le 1 mancanti' }))

    expect(await screen.findByText(/Programma «Tre giorni» creato su Hevy: 2 schede/)).toBeInTheDocument()
    const retry = calls.filter((c) => c.url === '/api/routine-programs')[1].body as {
      folderId: number
      routines: { title: string }[]
    }
    expect(retry.folderId).toBe(42)
    expect(retry.routines.map((r) => r.title)).toEqual(['Giorno 2 – Petto'])
  })

  it('shows the refusal when the whole request is refused', async () => {
    backend({ status: 403 })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await askClaude(user)

    await user.click(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Le modifiche a Hevy sono spente.')
    expect(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' })).toBeEnabled()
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
        else if (url === '/api/routine-programs') {
          status = 201
          answer = {
            folderId: 9,
            folderTitle: body.folderTitle,
            results: body.routines.map((r: { title: string; exercises: unknown[] }, k: number) => ({
              routine: { id: `r-7${k}`, title: r.title, updatedAt: '', exercises: r.exercises },
              error: null,
            })),
          }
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
    await user.click(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' }))

    await screen.findByText(/Programma «Volume» creato su Hevy/)
    expect(calls.find((c) => c.url === '/api/routine-programs')?.body).toMatchObject({ folderTitle: 'Volume' })
    const links = calls.filter((c) => c.url === '/api/plans/p-1/phases/f-2/routines')
    expect(links.map((c) => c.body)).toEqual([{ routineId: 'r-70' }, { routineId: 'r-71' }])
  })

  it('says so when the routines are on Hevy but could not be linked to the phase', async () => {
    planBackend(500)
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Gambe e petto separati.')
    await user.click(screen.getByRole('button', { name: 'Crea cartella e 2 schede su Hevy' }))

    expect(await screen.findByText(/non sono riuscito a collegarla alla fase/)).toBeInTheDocument()
    expect(screen.getByText(/Programma «Volume» creato su Hevy/)).toBeInTheDocument()
  })
})
