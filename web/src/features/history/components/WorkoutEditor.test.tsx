import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { clearWorkouts, readActive, readOutbox, saveActive, saveOutbox } from '../../../shared/offline/workoutStore'

const times = { startTime: '2026-12-29T18:00:00Z', endTime: '2026-12-29T19:00:00Z' }
const summary = (source = 'GHISA') => ({
  id: 'w-1',
  title: 'Spinta',
  routineId: 'r-1',
  ...times,
  durationMinutes: 60,
  exercises: 2,
  sets: 3,
  volumeKg: 800,
  source,
})
const set = (exerciseIndex: number, setIndex: number, completedAt: string) => ({
  exerciseIndex,
  templateId: `T${exerciseIndex}`,
  exerciseTitle: `Esercizio ${exerciseIndex}`,
  setIndex,
  type: 'normal',
  weightKg: 40,
  reps: 8,
  durationSeconds: null,
  distanceMeters: null,
  rpe: null,
  completedAt,
})
const sets = [set(0, 0, '2026-12-29T18:05:00Z'), set(0, 1, '2026-12-29T18:10:00Z'), set(1, 0, '2026-12-29T18:20:00Z')]

/** `put` is the status of the PUT; null means no network for anything once `down` is called. */
function backend(put = 200, source = 'GHISA') {
  let offline = false
  const fake = vi.fn((url: string, init?: RequestInit) => {
    if (offline) return Promise.reject(new TypeError('offline'))
    if (init?.method === 'PUT')
      return Promise.resolve(
        new Response(JSON.stringify(put === 200 ? {} : { message: 'Rifiutato.' }), { status: put }),
      )
    const answer =
      url === '/api/workouts/w-1'
        ? { summary: summary(source), sets }
        : url === '/api/exercise-templates'
          ? [
              { id: 'T0', type: 'weight_reps' },
              { id: 'T1', type: 'weight_reps' },
            ]
          : []
    return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }))
  })
  vi.stubGlobal('fetch', fake)
  return Object.assign(fake, {
    down: () => {
      offline = true
    },
  })
}
const open = () =>
  render(
    <MemoryRouter initialEntries={['/allenamenti/w-1']}>
      <App />
    </MemoryRouter>,
  )
const puts = (fake: ReturnType<typeof backend>) => fake.mock.calls.filter(([, init]) => init?.method === 'PUT')
const tap = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const weight = () => screen.getAllByRole('textbox', { name: 'Serie 1: peso (kg)' })[0]

afterEach(() => {
  clearWorkouts()
  clearApiCache()
  vi.unstubAllGlobals()
})

describe('editing a finished workout', () => {
  it('sends the same workout with the changes, keeping times and ticks, and leaves the phone alone', async () => {
    const live = { id: 'id-live', routineId: 'r-1', title: 'Altro', exercises: [], edited: true }
    saveActive(live)
    saveOutbox([{ id: 'id-queued', owner: 'x', body: { title: 'Altro', routineId: 'r-1', ...times, sets: [] } }])
    const fake = backend()
    open()
    await tap('Modifica allenamento')
    await userEvent.clear(weight())
    await userEvent.type(weight(), '42,5')
    await userEvent.selectOptions(screen.getAllByRole('combobox', { name: 'Serie 1: RPE' })[0], '9')
    await userEvent.click(screen.getAllByRole('button', { name: 'Serie 1: togli' })[1])
    await userEvent.click(screen.getAllByRole('button', { name: 'Serie' })[0])
    expect(screen.getByRole('textbox', { name: 'Serie 3: peso (kg)' })).toHaveValue('40')
    const before = fake.mock.calls.length
    await tap('Salva')

    await waitFor(() => expect(screen.getByRole('button', { name: 'Modifica allenamento' })).toBeInTheDocument())
    expect(puts(fake)).toHaveLength(1)
    expect(puts(fake)[0][0]).toBe('/api/workouts/w-1')
    const body = JSON.parse(puts(fake)[0][1]!.body as string)
    expect(body).toMatchObject({ title: 'Spinta', routineId: 'r-1', ...times })
    expect(
      body.sets.map((s: ReturnType<typeof set>) => [s.exerciseIndex, s.setIndex, s.weightKg, s.rpe, s.completedAt]),
    ).toEqual([
      [0, 0, 42.5, 9, '2026-12-29T18:05:00Z'],
      [0, 1, 40, null, '2026-12-29T18:10:00Z'],
      [0, 2, 40, null, '2026-12-29T18:10:00Z'],
    ])
    await waitFor(() =>
      expect(fake.mock.calls.slice(before).map(([url]) => url)).toEqual(
        expect.arrayContaining(['/api/workouts/w-1', '/api/last-sets']),
      ),
    )
    expect(readActive()).toEqual(live)
    expect(readOutbox().map((p) => p.id)).toEqual(['id-queued'])
  })

  it('does not save an invalid number or a workout with no sets, and "Annulla" sends nothing', async () => {
    const fake = backend()
    open()
    await tap('Modifica allenamento')
    await userEvent.type(weight(), '.000,5')
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled()
    for (let left = 3; left > 0; left--) await userEvent.click(screen.getAllByRole('button', { name: /: togli$/ })[0])
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled()
    await tap('Annulla')
    expect(await screen.findByRole('button', { name: 'Modifica allenamento' })).toBeInTheDocument()
    expect(puts(fake)).toHaveLength(0)
  })

  it('says why it cannot edit without network', async () => {
    const fake = backend()
    open()
    await screen.findByRole('button', { name: 'Modifica allenamento' })
    fake.down()
    await tap('Modifica allenamento')
    expect(await screen.findByText(/per modificare serve la connessione/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull()
  })

  it.each([
    ['refused', 400, false, 'Rifiutato.'],
    ['logged out', 401, false, /Sessione scaduta/],
    ['offline', 200, true, /serve la connessione/],
  ])('keeps what was typed when the save fails: %s', async (_, status, down, message) => {
    const fake = backend(status)
    open()
    await tap('Modifica allenamento')
    await userEvent.clear(weight())
    await userEvent.type(weight(), '45')
    if (down) fake.down()
    await tap('Salva')
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(weight()).toHaveValue('45')
    expect(readOutbox()).toEqual([])
  })

  it.each([
    ['another account', '/api/me', { email: 'b@example.com' }, 200, /altro account/],
    [
      'changed meanwhile',
      '/api/workouts/w-1',
      { summary: summary(), sets: sets.slice(1) },
      200,
      /cambiato nel frattempo/,
    ],
    ['deleted meanwhile', '/api/workouts/w-1', {}, 404, /non esiste più/],
  ])('does not send and keeps the text: %s', async (_, path, answer, status, message) => {
    const fake = backend()
    open()
    await tap('Modifica allenamento')
    await userEvent.clear(weight())
    await userEvent.type(weight(), '45')
    const usual = fake.getMockImplementation()!
    fake.mockImplementation((url, init) =>
      url === path ? Promise.resolve(new Response(JSON.stringify(answer), { status })) : usual(url, init),
    )
    await tap('Salva')
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(weight()).toHaveValue('45')
    expect(puts(fake)).toHaveLength(0)
  })

  it('gives up on a save with no answer and lets it be tried again', async () => {
    const fake = backend()
    open()
    await tap('Modifica allenamento')
    const late = new AbortController()
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(late.signal)
    const usual = fake.getMockImplementation()!
    fake.mockImplementation((url, init) =>
      init?.method === 'PUT'
        ? new Promise((_, reject) =>
            init.signal!.addEventListener('abort', () => reject(new DOMException('', 'TimeoutError'))),
          )
        : usual(url, init),
    )
    await tap('Salva')
    await waitFor(() => expect(puts(fake)).toHaveLength(1))
    late.abort()
    expect(await screen.findByText(/non ha risposto in tempo/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salva' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeEnabled()
    timeout.mockRestore()
  })

  it.each([
    [404, /non esiste più/],
    [401, /Sessione scaduta/],
  ])('says why it cannot open the editor: %s', async (status, message) => {
    const fake = backend()
    open()
    await screen.findByRole('button', { name: 'Modifica allenamento' })
    fake.mockImplementation(() => Promise.resolve(new Response('{}', { status })))
    await tap('Modifica allenamento')
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  it('is not offered for a Hevy workout', async () => {
    backend(200, 'HEVY')
    open()
    expect(await screen.findByText('Durata')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Modifica allenamento' })).toBeNull()
  })
})
