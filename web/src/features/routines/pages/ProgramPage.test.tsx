import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import type { ExerciseTemplate, ProgramProposal } from '../../../shared/types/types'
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
    selectable: true,
    aliases: [],
  },
  {
    id: 'tmpl-bench',
    title: 'Bench Press (Barbell)',
    type: 'weight_reps',
    primaryMuscleGroup: 'chest',
    secondaryMuscleGroups: [],
    equipment: 'barbell',
    custom: false,
    selectable: true,
    aliases: [],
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
    {
      name: 'Gambe',
      exercises: [exercise('tmpl-squat', 'Squat (Barbell)')],
      unmatched: ['Hack Squat'],
    },
    {
      name: 'Petto',
      exercises: [exercise('tmpl-bench', 'Bench Press (Barbell)')],
      unmatched: [],
    },
  ],
}

interface Call {
  method: string
  url: string
  body: unknown
}

/** The fake backend. {@code refuse}: the first confirm fails. */
function backend(options: { refuse?: boolean; profile?: unknown } = {}) {
  const calls: Call[] = []
  let refuse = options.refuse
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method: init?.method ?? 'GET', url, body })
      let status = 200
      let answer: unknown = templates
      if (url === '/api/program-proposals') answer = program
      else if (url === '/api/plans/active') status = 404
      else if (url === '/api/profile' && options.profile) answer = options.profile
      else if (url.startsWith('/api/plan-start')) {
        if (refuse) status = 400
        answer = refuse ? { detail: 'Scegli l’orario.' } : {}
        refuse = false
      }
      return Promise.resolve({
        ok: status < 400,
        status,
        json: () => Promise.resolve(answer),
      } as Response)
    }),
  )
  return calls
}
const confirms = (calls: Call[]) => calls.filter((c) => c.url.startsWith('/api/plan-start'))
// biome-ignore lint/suspicious/noExplicitAny: the body sent, read loosely
const sent = (calls: Call[], i = 0) => confirms(calls)[i].body as any

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  clearApiCache()
})

async function askClaude(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Chiedi al coach' }))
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
    await user.click(screen.getByRole('button', { name: 'Chiedi al coach' }))

    expect(await screen.findByText('Gambe e petto separati.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({
      daysPerWeek: 4,
      goal: 'massa',
      request: '',
    })
    expect(screen.getByText(/Il coach ha proposto 2 giorni invece di 4/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 1 · Gambe' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Giorno 2 · Petto' })).toBeInTheDocument()
    expect(screen.getByText(/Hack Squat/)).toBeInTheDocument()
    expect(screen.getAllByLabelText('Nome della scheda')[0]).toHaveValue('Giorno 1 – Gambe')
    expect(screen.getByLabelText(/Nome del programma/)).toHaveValue('Tre giorni')
    expect(confirms(calls)).toHaveLength(0)
  })

  const open = () =>
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
  const confirmButton = () => screen.getByRole('button', { name: 'Conferma e salva 2 schede' })

  it('starts from the days and goal of the profile', async () => {
    const calls = backend({ profile: { goal: 'Più forza', daysPerWeek: null, trainingWeekdays: [1, 2, 4, 5] } })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByLabelText('Obiettivo (facoltativo)')).toHaveValue('Più forza'))

    await askClaude(user)

    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toMatchObject({
      daysPerWeek: 4,
      goal: 'Più forza',
    })
  })

  it('confirms once: plan, routines with the edits and the chosen days', async () => {
    const calls = backend()
    const user = userEvent.setup()
    open()
    await askClaude(user)

    await user.clear(screen.getByLabelText(/Nome del programma/))
    await user.type(screen.getByLabelText(/Nome del programma/), 'Rientro')
    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    await user.clear(screen.getAllByLabelText('Nome della scheda')[1])
    await user.type(screen.getAllByLabelText('Nome della scheda')[1], 'Petto e spalle')
    await user.click(screen.getByRole('button', { name: 'Martedì' }))
    await waitFor(() => expect(confirmButton()).toBeEnabled())
    await user.click(confirmButton())

    expect(await screen.findByText(/Programma «Rientro» salvato: 2 schede/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Vai al calendario' })).toHaveAttribute('href', '/piano/settimana')
    expect(confirms(calls)).toHaveLength(1)
    expect(sent(calls)).toMatchObject({
      plan: { name: 'Rientro', daysPerWeek: 3, phases: [{ weeks: 6 }] },
      phaseId: null,
      routines: [
        { title: 'Giorno 1 – Gambe', folder: 'Rientro' },
        { title: 'Petto e spalle', folder: 'Rientro' },
      ],
      weekdays: [1, 2, 4],
      time: '18:00',
    })
    expect(calls.filter((c) => c.method !== 'GET' && c.url !== '/api/program-proposals')).toHaveLength(1)
  })

  it('keeps every edit of a set, a trailing zero included', async () => {
    const calls = backend()
    const user = userEvent.setup()
    open()
    await askClaude(user)
    const type = async (field: RegExp, value: string) => {
      const input = screen.getAllByLabelText(field)[0]
      await user.clear(input)
      await user.type(input, value)
    }

    await type(/: ripetizioni$/, '12')
    await type(/: peso \(kg\)/, '62.50')
    await waitFor(() => expect(confirmButton()).toBeEnabled())
    await user.click(confirmButton())

    await screen.findByText(/salvato: 2 schede/)
    expect(sent(calls).routines[0].exercises[0].sets[0]).toMatchObject({
      reps: 12,
      weightKg: 62.5,
    })
  })

  it('refuses an empty program name and fewer days than routines', async () => {
    backend()
    const user = userEvent.setup()
    open()
    await askClaude(user)
    await waitFor(() => expect(confirmButton()).toBeEnabled())

    await user.click(screen.getByRole('button', { name: 'Lunedì' }))
    expect(confirmButton()).toBeDisabled()
    expect(screen.getByText('Scegli almeno 2 giorni.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lunedì' }))
    await user.click(screen.getByRole('button', { name: 'Giorno 2 · Petto' }))
    const reps = screen.getAllByLabelText(/: ripetizioni$/)[1]
    await user.clear(reps)
    await user.type(reps, '5000')
    await user.click(screen.getByRole('button', { name: 'Giorno 1 · Gambe' }))
    expect(
      screen.getByRole('button', {
        name: '⚠ Giorno 2 · Petto · da correggere',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Correggi i valori segnalati in: Giorno 2 · Petto.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Nome del programma/))
    expect(screen.getByText('Scrivi il nome del programma.')).toBeInTheDocument()
    expect(confirmButton()).toBeDisabled()
  })

  it('keeps the proposal and its ids when refused or closed, and sends them again', async () => {
    const calls = backend({ refuse: true })
    const user = userEvent.setup()
    const first = open()
    await askClaude(user)
    expect(screen.getByRole('heading', { name: 'Tre giorni' })).toHaveFocus()
    await waitFor(() => expect(confirmButton()).toBeEnabled())
    await user.click(confirmButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('Non so se è stato salvato, riprova.')
    expect(screen.getByRole('alert')).toHaveFocus()

    first.unmount()
    open()
    expect(await screen.findByText('Gambe e petto separati.')).toBeInTheDocument()
    await waitFor(() => expect(confirmButton()).toBeEnabled())
    await user.click(confirmButton())

    await screen.findByText(/Programma «Tre giorni» salvato/)
    expect(sent(calls, 1).routines.map((r: { id: string }) => r.id)).toEqual(
      sent(calls, 0).routines.map((r: { id: string }) => r.id),
    )
    expect(localStorage.getItem('ghisa.draft.program.new')).toBeNull()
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
                json: () =>
                  Promise.resolve({
                    message: 'Claude non ha risposto: riprova.',
                  }),
              } as Response)
            : ({
                ok: true,
                status: 200,
                json: () => Promise.resolve(templates),
              } as Response),
        ),
      ),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ProgramPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Chiedi al coach' }))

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
        routineIds: [] as string[],
      },
    ],
  }

  function planBackend() {
    const calls: Call[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ method: init?.method ?? 'GET', url, body })
        let answer: unknown = templates
        if (url === '/api/plans/active') answer = plan
        else if (url === '/api/program-proposals') answer = program
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(answer),
        } as Response)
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
    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))
    expect(calls.find((c) => c.url === '/api/program-proposals')?.body).toEqual({
      daysPerWeek: 5,
      goal: 'massa',
      request: 'Schede per la fase «Volume»',
    })

    await screen.findByText('Gambe e petto separati.')
    expect(screen.getByLabelText(/Nome del programma/)).toHaveValue('Volume')
    await user.click(screen.getByRole('button', { name: 'Conferma e salva 2 schede' }))

    await screen.findByText(/Programma «Volume» salvato/)
    expect(sent(calls)).toMatchObject({
      plan: null,
      phaseId: 'f-2',
      routines: [{ folder: 'Volume' }, {}],
    })
  })

  it('on a change of phase says what gets archived and confirms both at once', async () => {
    const before = plan.phases
    plan.phases = [
      { ...before[0], id: 'f-1', name: 'Base', routineIds: ['r-old'] },
      { ...before[0], position: 1, state: 'UPCOMING' },
    ]
    const calls = planBackend()
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/schede/programma?plan=p-1&phase=f-2&from=f-1']}>
        <ProgramPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Cambio di fase: quando confermi chiudi «Base»/)).toBeInTheDocument()
    await askClaude(user)
    expect(confirms(calls)).toEqual([])
    await user.click(screen.getByLabelText('Metti le schede in calendario'))
    expect(screen.getByText(/le sedute con le vecchie schede passano/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Conferma e cambia fase' }))

    expect(await screen.findByText(/Fase «Base» chiusa/)).toBeInTheDocument()
    expect(confirms(calls)[0].url).toContain('/api/plan-start/after/f-1')
    plan.phases = before
  })
})
