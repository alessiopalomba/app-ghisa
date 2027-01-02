import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { RoutinesPage } from './RoutinesPage'

const routine = (id: string, title: string, folder: string | null) => ({
  id,
  title,
  folder,
  sourceHevyId: null,
  updatedAt: '2026-12-29T10:00:00Z',
  exercises: [],
})
const routines = [
  routine('o-1', 'Gambe A', 'Rientro'),
  routine('o-2', 'Spinta', 'Rientro'),
  routine('o-3', 'Libera', null),
]
const plan = {
  id: 'p-1',
  name: 'Anno',
  goal: null,
  daysPerWeek: 4,
  startsOn: '2026-12-01',
  endsOn: '2027-01-01',
  status: 'ACTIVE',
  phases: [
    {
      id: 'f-1',
      position: 0,
      kind: 'ACCUMULATION',
      name: 'Volume',
      weeks: 4,
      notes: null,
      startsOn: '2026-12-01',
      endsOn: '2026-12-28',
      state: 'CURRENT',
      daysLeft: 4,
      routineIds: ['o-1'],
    },
    {
      id: 'f-2',
      position: 1,
      kind: 'DELOAD',
      name: 'Scarico',
      weeks: 1,
      notes: null,
      startsOn: '2026-12-29',
      endsOn: '2027-01-04',
      state: 'UPCOMING',
      daysLeft: 11,
      routineIds: ['o-2'],
    },
  ],
}
let withPlan = false

/** {@code pending}: Hevy routines not copied yet; the import brings them in. */
function backend(options: { pending?: number; sync?: number; own?: unknown[]; sessions?: unknown[] } = {}) {
  withPlan = false
  let pending = options.pending ?? 0
  const calls: { method: string; url: string; body?: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url, body: init?.body as string | undefined })
      const reply = (status: number, answer: unknown) =>
        Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
      if (url === '/api/week/schedule') return reply(200, { sessions: options.sessions ?? [] })
      if (url === '/api/plans/active') return reply(withPlan ? 200 : 404, withPlan ? plan : { message: 'No' })
      if (url === '/api/sync') return reply(options.sync ?? 200, { message: 'Ok' })
      if (url === '/api/own-routines/import') {
        const imported = pending
        pending = 0
        return reply(200, { imported, skipped: 0 })
      }
      if (url === '/api/own-routines/pending')
        return reply(200, {
          count: pending,
          routines: pending > 0 ? [{ id: 'h-1', title: 'Di Hevy', folderId: null, exercises: [] }] : [],
          referenced: pending > 0 ? ['h-1'] : [],
        })
      if (url === '/api/own-routines') return reply(200, options.own ?? routines)
      if (url === '/api/own-routines/folder-archive') return reply(200, { titles: ['Gambe A', 'Spinta'] })
      return method === 'GET' ? reply(200, []) : Promise.resolve(new Response(null, { status: 204 }))
    }),
  )
  return calls
}

const show = () =>
  render(
    <MemoryRouter>
      <RoutinesPage />
    </MemoryRouter>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
})

describe('routines page', () => {
  it('shows the own routines by folder and offers to archive a real folder only', async () => {
    backend()
    show()

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Rientro',
      'Senza cartella',
    ])
    expect(screen.getAllByRole('button', { name: 'Archivia la cartella' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Archivio' })).toHaveAttribute('href', '/schede/archivio')
    expect(screen.queryByRole('button', { name: 'Copia in Ghisa' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Altro' })).toHaveLength(3)
    expect(screen.queryByText('Squat (Barbell)', { selector: '.ex-en' })).not.toBeInTheDocument()
  })

  it('archives the whole folder after the user confirms', async () => {
    const calls = backend()
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Archivia la cartella' }))
    expect(screen.getByText(/Metto in archivio 2 schede/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('archive') && c.method === 'POST')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    expect(await screen.findByText('In archivio: Gambe A, Spinta.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/own-routines/folder-archive')?.body).toBe('{"folder":"Rientro"}')
  })

  it('archives one routine only after the user confirms', async () => {
    const calls = backend({ own: [routine('o-3', 'Libera', null)] })
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Archivia scheda' }))
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    await vi.waitFor(() => expect(calls.some((c) => c.url === '/api/own-routines/o-3/archive')).toBe(true))
    expect(await screen.findByText('«Libera» è in archivio.')).toBeInTheDocument()
  })

  it('takes the sessions of a deleted routine as a changed program, to propose what follows', async () => {
    const sessions = [{ id: 's-1', routineId: 'o-3' }]
    const calls = backend({ own: [routine('o-3', 'Libera', null)], sessions })
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Elimina scheda' }))
    expect(await screen.findByText(/la sua sessione viene tolta dal programma/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sì, eliminala' }))

    expect(await screen.findByText('«Libera» eliminata.')).toBeInTheDocument()
    await vi.waitFor(() => expect(calls.some((c) => c.url === '/api/linked-changes')).toBe(true))
    expect(JSON.parse(calls.find((c) => c.url === '/api/linked-changes')?.body ?? '')).toEqual({
      kind: 'SCHEDULE',
      sessions,
    })
  })

  it('with a plan shows only the routines of the phase followed and those in no phase', async () => {
    backend()
    withPlan = true
    show()

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Libera' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Spinta' })).not.toBeInTheDocument()
    expect(screen.getByText(/^Fase «Volume» del piano/)).toBeInTheDocument()
  })

  it('brings the Hevy routines into Ghisa with one button, reading Hevy first, and says the result', async () => {
    const calls = backend({ pending: 2, own: [] })
    const user = userEvent.setup()
    show()

    // Until then the one the plan or the program uses is shown and can be started, without edit actions.
    expect(await screen.findByRole('heading', { name: 'Di Hevy' })).toBeInTheDocument()
    expect(screen.getByText(/Le usano il piano o il programma/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inizia' })).toHaveAttribute('href', '/allenati/h-1')
    expect(screen.queryByRole('button', { name: 'Archivia scheda' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Copia in Ghisa' }))

    expect(await screen.findByText('Fatto: 2 schede ora sono in Ghisa.')).toBeInTheDocument()
    expect(screen.queryByText(/Le usano il piano o il programma/)).not.toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.url)).toEqual([
      '/api/sync',
      '/api/own-routines/import',
    ])
    // The copies kept on the phone follow: today's agenda must not stay the one from before.
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/week/agenda'))).toBe(true))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Copia in Ghisa' })).not.toBeInTheDocument())
  })

  it('still copies what was read before when Hevy does not answer', async () => {
    backend({ pending: 1, sync: 502, own: [] })
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Copia in Ghisa' }))

    expect(
      await screen.findByText(
        'Fatto: 1 scheda ora è in Ghisa. Hevy in questo momento non risponde: ho usato le schede come le avevo lette l’ultima volta.',
      ),
    ).toBeInTheDocument()
  })
})
