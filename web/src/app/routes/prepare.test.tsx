import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthGate } from '../../shared/api/AuthGate'
import { SetupPage } from './SetupPage'

const exercise = {
  templateId: 'tmpl-squat',
  title: 'Squat',
  supersetId: null,
  restSeconds: 90,
  notes: [],
  sets: [{ type: 'normal', weightKg: null, reps: null, repRangeStart: 8, repRangeEnd: 12 }],
}
const program = (title: string, count: number) => ({
  title,
  rationale: `Motivo di ${title}.`,
  costUsd: 0,
  days: Array.from({ length: count }, (_, i) => ({ name: `Parte ${i + 1}`, exercises: [exercise], unmatched: [] })),
})
const injury = { id: 'i', bodyArea: 'Ginocchio', status: 'ACTIVE' }

interface Options {
  admin?: boolean
  coach?: 'ok' | 'fails'
  injuries?: unknown[]
  /** The starter and the coach answer only when this settles. */
  hold?: Promise<void>
  /** The confirm answers only when this settles. */
  holdConfirm?: Promise<void>
  routines?: unknown[]
}

/** An invented backend. */
function backend({ admin = false, coach = 'ok', injuries = [], hold, holdConfirm, routines = [] }: Options = {}) {
  const calls: { url: string; body: unknown }[] = []
  const data: Record<string, unknown> = {
    '/api/me': { login: true, email: 'a@example.com', name: null, role: admin ? 'ADMIN' : 'USER' },
    '/api/profile': {
      daysPerWeek: 6,
      trainingWeekdays: [1, 2, 3, 4, 5, 6],
      trainingTime: '07:30:00',
      equipment: 'Manubri',
    },
    '/api/injuries': injuries,
    '/api/own-routines': routines,
    '/api/week/schedule': { sessions: [] },
    '/api/exercise-templates': [
      {
        id: 'tmpl-squat',
        title: 'Squat',
        type: 'weight_reps',
        primaryMuscleGroup: 'quadriceps',
        secondaryMuscleGroups: [],
        equipment: 'dumbbell',
        custom: false,
        selectable: true,
        aliases: [],
      },
    ],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const route = url.split('?')[0]
      const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
      if (init?.method !== 'POST') {
        return route in data ? answer(data[route]) : answer({}, 404)
      }
      calls.push({ url: route, body: JSON.parse(String(init.body)) })
      if (route === '/api/plan-start/starter') {
        await hold
        return answer({ ...program('Programma base', 4), injuries })
      }
      if (route === '/api/program-proposals') {
        await hold
        return coach === 'ok' ? answer(program('Su misura', 3)) : answer({ detail: 'Il coach non risponde.' }, 502)
      }
      await holdConfirm
      return answer({})
    }),
  )
  const sent = (url: string) => calls.filter((c) => c.url === url).map((c) => c.body)
  return { sent }
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}
/** A promise and the way to let it through. */
function gate() {
  let release = () => {}
  const wait = new Promise<void>((done) => {
    release = done
  })
  return { wait, release }
}

const open = () =>
  render(
    <MemoryRouter initialEntries={['/guida/allenamento']}>
      <AuthGate>
        <Routes>
          <Route path="/guida/:passo?" element={<SetupPage />} />
        </Routes>
        <Where />
      </AuthGate>
    </MemoryRouter>,
  )
const button = (name: string) => screen.findByRole('button', { name })
const ready = async (name: string) => {
  const found = await button(name)
  await waitFor(() => expect(found).toHaveAttribute('aria-disabled', 'false'))
  return found
}

afterEach(() => vi.unstubAllGlobals())

describe('«Prepara tutto» without the coach', () => {
  it('builds the starter programme, one session for each routine, and goes on to the next step', async () => {
    let release = () => {}
    const { sent } = backend({
      injuries: [injury],
      hold: new Promise<void>((done) => {
        release = done
      }),
    })
    const user = userEvent.setup()
    open()
    await user.dblClick(await ready('Prepara tutto'))
    release()
    expect(await screen.findByText('Motivo di Programma base.')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Ginocchio. Gli esercizi NON sono stati cambiati')
    expect(screen.getByText(/un programma base a regole fisse/)).toBeInTheDocument()
    expect(screen.queryByText(/il coach/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Hevy/)).not.toBeInTheDocument()
    expect(sent('/api/plan-start/starter')).toEqual([{}])
    expect(sent('/api/program-proposals')).toHaveLength(0)

    await user.click(await button('Conferma e salva 4 schede'))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/guida/orari'))
    expect(screen.getByText(/salvato: 4 schede, già in calendario/)).toBeInTheDocument()
    const [body] = sent('/api/plan-start') as { weekdays: number[]; time: string; routines: unknown[] }[]
    expect(body.weekdays).toEqual([1, 2, 4, 5])
    expect(body.time).toBe('07:30')
    expect(body.routines).toHaveLength(4)
    expect(localStorage.getItem('ghisa.draft.program.setup')).toBeNull()
  })

  it('keeps the draft when the step is left, and a late answer does not replace it', async () => {
    let release = () => {}
    const { sent } = backend({
      hold: new Promise<void>((done) => {
        release = done
      }),
    })
    const user = userEvent.setup()
    const first = open()
    await user.click(await ready('Prepara tutto'))
    first.unmount()
    release()
    await waitFor(() => expect(localStorage.getItem('ghisa.draft.program.setup')).toContain('Programma base'))

    open()
    const name = await screen.findByLabelText(/Nome del programma/)
    await user.clear(name)
    await user.type(name, 'Il mio')
    expect(localStorage.getItem('ghisa.draft.program.setup')).toContain('Il mio')
    expect(sent('/api/plan-start')).toHaveLength(0)
  })

  it('asks before preparing again over a proposal', async () => {
    const { sent } = backend()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    await user.click(await ready('Prepara di nuovo'))
    expect(confirm).toHaveBeenCalled()
    expect(sent('/api/plan-start/starter')).toHaveLength(1)
    confirm.mockRestore()
  })
})

describe('«Prepara tutto» with the coach', () => {
  it('asks the coach with the answers already given', async () => {
    const { sent } = backend({ admin: true, injuries: [injury] })
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    expect(await screen.findByText('Motivo di Su misura.')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Controlla che gli esercizi ne tengano conto.')
    expect(sent('/api/program-proposals')).toEqual([{ daysPerWeek: 6, goal: '', request: '' }])
    expect(sent('/api/plan-start/starter')).toHaveLength(0)
  })

  it('offers the starter programme when the coach fails', async () => {
    const { sent } = backend({ admin: true, coach: 'fails' })
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    await user.click(await button('Usa il programma base'))
    expect(await screen.findByText('Motivo di Programma base.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(sent('/api/plan-start/starter')).toHaveLength(1)
  })
})

describe('while waiting, leaving and coming back', () => {
  it('keeps the coach failure where it is until the starter programme arrives', async () => {
    const slow = gate()
    backend({ admin: true, coach: 'fails' })
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    const other = await button('Usa il programma base')
    expect(screen.getByRole('button', { name: 'Riprova' }).parentElement).toContainElement(other)
    expect(screen.getByRole('button', { name: 'Prepara tutto' })).toHaveClass('btn-ghost')
    const real = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url === '/api/plan-start/starter' ? slow.wait.then(() => real(url, init)) : real(url, init),
    )
    await user.dblClick(other)
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
    expect(other).toBeInTheDocument()
    slow.release()
    expect(await screen.findByText('Motivo di Programma base.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Riprova' })).not.toBeInTheDocument()
  })

  it.each([
    ['the coach', true, 'Motivo di Su misura.'],
    ['the starter programme', false, 'Motivo di Programma base.'],
  ])('shows the wait for %s again, then the proposal', async (_, admin, reason) => {
    const slow = gate()
    const { sent } = backend({ admin, hold: slow.wait })
    const user = userEvent.setup()
    const first = open()
    await user.click(await ready('Prepara tutto'))
    first.unmount()
    open()
    expect(await button('Sto preparando…')).toHaveAttribute('aria-disabled', 'true')
    slow.release()
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(sent(admin ? '/api/program-proposals' : '/api/plan-start/starter')).toHaveLength(1)
  })

  it.each([
    [false, 'Il mio'],
    [true, 'Programma base'],
  ])('asks before a late answer replaces what is on screen (accepted: %s)', async (accepted, name) => {
    const slow = gate()
    backend()
    const user = userEvent.setup()
    const first = open()
    await user.click(await ready('Prepara tutto'))
    const field = await screen.findByLabelText(/Nome del programma/)
    await user.clear(field)
    await user.type(field, 'Il mio')
    const real = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url === '/api/plan-start/starter' ? slow.wait.then(() => real(url, init)) : real(url, init),
    )
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(await ready('Prepara di nuovo'))
    first.unmount()
    open()
    await button('Sto preparando…')
    confirm.mockReturnValue(accepted)
    slow.release()
    await ready('Prepara di nuovo')
    expect(screen.getByLabelText(/Nome del programma/)).toHaveValue(name)
    confirm.mockRestore()
  })

  it('comes back to a confirm on its way without offering to send it again', async () => {
    const slow = gate()
    const { sent } = backend({ holdConfirm: slow.wait })
    const user = userEvent.setup()
    const first = open()
    await user.click(await ready('Prepara tutto'))
    await user.click(await button('Conferma e salva 4 schede'))
    first.unmount()
    open()
    expect(await button('Sto salvando…')).toBeDisabled()
    slow.release()
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/guida/orari'))
    expect(localStorage.getItem('ghisa.draft.program.setup')).toBeNull()
    expect(sent('/api/plan-start')).toHaveLength(1)
  })
})

describe('the draft and the step revisited', () => {
  it('discards the draft, asking only when it was edited; the way by hand stays', async () => {
    backend()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    await user.click(await button('Scarta la bozza'))
    expect(confirm).not.toHaveBeenCalled()
    expect(localStorage.getItem('ghisa.draft.program.setup')).toBeNull()
    expect(screen.getByRole('button', { name: 'Prepara tutto' })).toHaveFocus()

    await user.click(await ready('Prepara tutto'))
    expect(screen.getByRole('link', { name: 'Crea una scheda a mano' })).toBeInTheDocument()
    const field = screen.getByLabelText(/Nome del programma/)
    await user.clear(field)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(/Scrivi il nome del programma/)
    await user.click(screen.getByRole('button', { name: 'Vai al nome' }))
    expect(field).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Scarta la bozza' }))
    expect(confirm).toHaveBeenCalled()
    expect(field).toBeInTheDocument()
    confirm.mockRestore()
  })

  it('forgets an old failure of the confirm at the next edit', async () => {
    backend()
    const user = userEvent.setup()
    open()
    await user.click(await ready('Prepara tutto'))
    const real = globalThis.fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.startsWith('/api/plan-start') ? Promise.reject(new TypeError('offline')) : real(url, init),
    )
    await user.click(await button('Conferma e salva 4 schede'))
    expect(await screen.findByText(/Non so se è stato salvato/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Nome del programma/), ' 2')
    expect(screen.queryByText(/Non so se è stato salvato/)).not.toBeInTheDocument()
  })

  it('says how many routines there are and offers a new program quietly', async () => {
    backend({ routines: [{ id: 'r', title: 'A', exercises: [] }] })
    open()
    expect(await screen.findByText('Hai già 1 scheda.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Prepara un nuovo programma' })).toHaveClass('btn-ghost')
  })
})
