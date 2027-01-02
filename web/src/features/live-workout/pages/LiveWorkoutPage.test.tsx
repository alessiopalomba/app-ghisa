import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import { AuthGate, LogoutButton } from '../../../shared/api/AuthGate'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { keepCopy, readCopy } from '../../../shared/offline/offlineCopy'
import { sendWorkouts } from '../../../shared/offline/sendWorkouts'
import { clearWorkouts, readActive, readOutbox, saveActive, saveOutbox } from '../../../shared/offline/workoutStore'

const set = {
  type: 'normal',
  weightKg: 40,
  reps: 8,
  repRangeStart: null,
  repRangeEnd: null,
  distanceMeters: null,
  durationSeconds: null,
  customMetric: null,
}
const routine = {
  id: 'r-1',
  title: 'Spinta',
  updatedAt: '',
  exercises: [
    { templateId: 'T1', title: 'Bench Press', supersetId: null, restSeconds: 90, notes: [], sets: [set, set] },
  ],
}
const answers: Record<string, unknown> = {
  '/api/routines/r-1': routine,
  '/api/exercise-templates': [
    {
      id: 'T1',
      title: 'Bench Press',
      type: 'weight_reps',
      primaryMuscleGroup: 'chest',
      secondaryMuscleGroups: ['shoulders'],
    },
  ],
  '/api/last-sets': [],
  '/api/injuries': [],
  '/api/me': { login: true, email: 'a@example.com', name: 'A', role: 'USER' },
}

/** `put` is the status of PUT /api/workouts; null means no network. */
function backend(put: number | null = 200) {
  const fake = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      return put == null
        ? Promise.reject(new TypeError('offline'))
        : Promise.resolve(new Response(JSON.stringify(put === 200 ? {} : { message: 'Rifiutato.' }), { status: put }))
    }
    return Promise.resolve(new Response(JSON.stringify(answers[url] ?? []), { status: 200 }))
  })
  vi.stubGlobal('fetch', fake)
  return fake
}
const puts = (fake: ReturnType<typeof backend>) => fake.mock.calls.filter(([, init]) => init?.method === 'PUT')
const open = (path = '/allenati/r-1') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )
const queue = (id: string) =>
  saveOutbox([
    {
      id,
      owner: 'a@example.com',
      body: {
        title: 'Spinta',
        routineId: 'r-1',
        startTime: '2026-12-29T18:00:00Z',
        endTime: '2026-12-29T19:00:00Z',
        sets: [],
      },
    },
  ])

afterEach(() => {
  clearWorkouts()
  vi.unstubAllGlobals()
})

describe('workout screen', () => {
  it('shows open injuries and matching exercise notes without blocking the workout', async () => {
    answers['/api/injuries'] = [
      { id: 'i1', status: 'ACTIVE', bodyArea: 'Spalla', muscleGroups: ['shoulders'] },
      { id: 'i2', status: 'RESOLVED', bodyArea: 'Petto', muscleGroups: ['chest'] },
    ]
    backend()
    open()
    expect(await screen.findByText('Infortuni aperti: Spalla.')).toBeInTheDocument()
    expect(screen.getByText('Fai attenzione: Spalla.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Serie 1 fatta' })).toBeInTheDocument()
    answers['/api/injuries'] = []
  })

  it('keeps the workout usable when injury data cannot be loaded', async () => {
    const fetch = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/injuries') return Promise.reject(new TypeError('offline'))
      if (init?.method === 'PUT') return Promise.resolve(new Response('{}', { status: 200 }))
      return Promise.resolve(new Response(JSON.stringify(answers[url] ?? []), { status: 200 }))
    })
    vi.stubGlobal('fetch', fetch)
    open()
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows set units in the header and fixes the finish bar after a set is ticked', async () => {
    backend()
    open()
    const header = (await screen.findByText('fatta')).parentElement
    expect(header).toHaveTextContent('kgrip.fatta')
    const bar = screen.getByRole('button', { name: 'Termina allenamento' }).parentElement
    expect(bar).not.toHaveAttribute('data-fixed')

    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    expect(bar).toHaveAttribute('data-fixed', 'true')
  })

  it('records a set with one tap and finds it again after a reload', async () => {
    backend()
    const first = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    const weight = screen.getByRole('textbox', { name: 'Serie 2: peso (kg)' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '42,5')
    first.unmount()

    open()
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('textbox', { name: 'Serie 2: peso (kg)' })).toHaveValue('42,5')
    expect(readActive()!.exercises[0].sets[1].weightKg).toBe(42.5)
  })

  it('without network keeps the finished workout and sends it once when it can', async () => {
    backend(null)
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    expect(await screen.findByText('Salvato sul telefono')).toBeInTheDocument()
    expect(readActive()).toBeNull()
    expect(readOutbox()[0].body.sets).toHaveLength(1)

    const fake = backend()
    await act(async () => {
      await Promise.all([sendWorkouts(), sendWorkouts()])
    })
    expect(puts(fake)).toHaveLength(1)
    expect(puts(fake)[0][0]).toMatch(/^\/api\/workouts\/[0-9a-f-]{36}$/)
    expect(readOutbox()).toEqual([])
  })

  it('asks to log in on a 401, without reloading or losing the workout', async () => {
    queue('id-401')
    backend(401)
    open('/nessuna')
    expect(await screen.findByRole('link', { name: 'Accedi con Google' })).toHaveAttribute('href', '/api/auth/google')
    expect(readOutbox()).toHaveLength(1)
  })

  it('does not retry a refused workout, and keeps it', async () => {
    queue('id-400')
    const fake = backend(400)
    open('/nessuna')
    expect(await screen.findByText(/Rifiutato\./)).toBeInTheDocument()
    await act(async () => {
      await sendWorkouts()
    })
    expect(puts(fake)).toHaveLength(1)
    expect(readOutbox()[0].error).toBe('Rifiutato.')
  })

  it('does not send a workout finished by another account', async () => {
    queue('id-other')
    saveOutbox(readOutbox().map((p) => ({ ...p, owner: 'b@example.com' })))
    const fake = backend()
    await sendWorkouts()
    expect(puts(fake)).toHaveLength(0)
    expect(readOutbox()).toHaveLength(1)
  })

  it('does not show or continue the workout of another account on the same phone', async () => {
    backend()
    const first = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    expect(readActive()!.owner).toBe('a@example.com')
    first.unmount()
    saveActive({ ...readActive()!, owner: 'b@example.com' })
    queue('id-b')
    saveOutbox(readOutbox().map((p) => ({ ...p, owner: 'b@example.com', error: 'Rifiutato.' })))

    open()
    expect(await screen.findByText(/iniziato da un altro account/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Serie 1 fatta' })).toBeNull()
    expect(screen.queryByText(/Non inviato/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Scartalo e inizia il tuo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, scartalo' }))
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toBeInTheDocument()
    expect(readActive()!.owner).toBe('a@example.com')
    expect(readOutbox()).toHaveLength(1)
  })

  it('drops the copies on the phone on a 401 while sending, and when the account changes', async () => {
    queue('id-401')
    keepCopy('/api/workouts', ['di a'])
    backend(401)
    await sendWorkouts()
    expect(readCopy('/api/workouts')).toBeUndefined()

    keepCopy('/api/me', { email: 'a@example.com' })
    keepCopy('/api/workouts', ['di a'])
    keepCopy('/api/me', { email: 'a@example.com' })
    expect(readCopy('/api/workouts')).toEqual(['di a'])
    keepCopy('/api/me', { email: 'b@example.com' })
    expect(readCopy('/api/workouts')).toBeUndefined()
  })

  it('makes a workout with nothing ticked again when it is reopened', async () => {
    backend()
    const first = open()
    await screen.findByRole('button', { name: 'Serie 1 fatta' })
    const old = readActive()!.id
    first.unmount()
    open()
    await waitFor(() => expect(readActive()?.id).not.toBe(old))
    await waitFor(() => expect(readActive()).not.toBeNull())
  })

  it('does not start another workout when this one is closed in another tab', async () => {
    const fake = backend()
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    const before = fake.mock.calls.length
    act(() => {
      saveActive(null)
    })
    expect(await screen.findByText('Questo allenamento è stato chiuso.')).toBeInTheDocument()
    expect(fake.mock.calls.slice(before).some(([url]) => url === '/api/last-sets')).toBe(false)
    expect(readActive()).toBeNull()
  })

  it('sends the ones behind a workout the server keeps failing on', async () => {
    queue('id-500')
    saveOutbox([...readOutbox(), { ...readOutbox()[0], id: 'id-ok' }])
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(JSON.stringify(answers['/api/me']), { status: url.endsWith('id-500') ? 500 : 200 }),
        ),
      ),
    )
    await sendWorkouts()
    expect(readOutbox().map((p) => p.id)).toEqual(['id-500'])
  })

  it('keeps a value it cannot read on screen, says why and does not let it be ticked', async () => {
    backend()
    const first = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    const weight = screen.getByRole('textbox', { name: 'Serie 2: peso (kg)' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '1.000,5')
    await userEvent.tab()
    expect(weight).toHaveValue('1.000,5')
    expect(screen.getByRole('alert')).toHaveTextContent('Serie 2, peso (kg): scrivi un numero da 0 a 1000')
    expect(screen.getByRole('button', { name: 'Serie 2 fatta' })).toBeDisabled()
    first.unmount()
    open()
    expect(await screen.findByRole('textbox', { name: 'Serie 2: peso (kg)' })).toHaveValue('1.000,5')
  })

  it('keeps type and RPE through a reload, with the set still ticked, and sends them', async () => {
    backend()
    const first = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    expect(screen.getByRole('combobox', { name: 'Serie 1: tipo' }).closest('details')).not.toHaveAttribute('open')
    await userEvent.click(screen.getByText('Serie 1', { selector: 'strong' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Serie 1: tipo' }), 'Cedimento')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Serie 1: RPE' }), '8,5')
    first.unmount()

    const fake = backend()
    open()
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: 'Serie 1: tipo' })).toHaveValue('failure')
    expect(screen.getByRole('combobox', { name: 'Serie 1: RPE' })).toHaveValue('8.5')
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    await waitFor(() => expect(puts(fake)).toHaveLength(1))
    expect(JSON.parse(puts(fake)[0][1]!.body as string).sets[0]).toMatchObject({ type: 'failure', rpe: 8.5 })
  })

  it('opens and finishes a workout saved before notes and RPE existed', async () => {
    const fake = backend()
    const values = { weightKg: 40, reps: 8, durationSeconds: null, distanceMeters: null }
    saveActive({
      id: 'id-old',
      routineId: 'r-1',
      owner: 'a@example.com',
      title: 'Spinta',
      exercises: [
        {
          key: 'k',
          templateId: 'T1',
          title: 'Bench Press',
          kind: 'weight_reps',
          restSeconds: 90,
          sets: [{ ...values, type: 'normal', completedAt: '2026-12-29T18:00:00.000Z', previous: null }],
        },
      ],
    })
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Termina allenamento' }))
    await waitFor(() => expect(puts(fake)).toHaveLength(1))
    expect(JSON.parse(puts(fake)[0][1]!.body as string).sets[0]).toMatchObject({ weightKg: 40 })
  })

  it('shows the notes of the routine under the exercise', async () => {
    answers['/api/routines/r-1'] = { ...routine, exercises: [{ ...routine.exercises[0], notes: ['Scapole chiuse'] }] }
    backend()
    open()
    expect(await screen.findByText('Scapole chiuse')).toBeInTheDocument()
    answers['/api/routines/r-1'] = routine
  })

  it('explains the words, open until a first workout is done or they are closed', async () => {
    backend()
    const first = open()
    const words = await screen.findByText('Come si legge')
    expect(words.closest('details')).toHaveAttribute('open')
    expect(screen.getByText(/Prima di iniziare scaldati/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    first.unmount()
    const again = open()
    expect((await screen.findByText('Come si legge')).closest('details')).toHaveAttribute('open')
    again.unmount()

    // Untick and discard: nothing was done, the words are still to be seen.
    saveActive(null)
    const discarded = open()
    expect((await screen.findByText('Come si legge')).closest('details')).toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    discarded.unmount()

    open()
    const later = await screen.findByText('Come si legge')
    expect(later.closest('details')).not.toHaveAttribute('open')
    await userEvent.click(later)
    expect(later.closest('details')).toHaveAttribute('open')
  })

  it('explains «s» and «m» only when the workout has those fields', async () => {
    backend()
    const first = open()
    await screen.findByText('Come si legge')
    expect(screen.queryByText(/^Secondi:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Metri:/)).not.toBeInTheDocument()
    first.unmount()

    saveActive(null)
    const templates = answers['/api/exercise-templates']
    answers['/api/exercise-templates'] = [{ id: 'T1', title: 'Bench Press', type: 'distance_duration' }]
    backend()
    open()
    expect(await screen.findByText(/^Secondi:/)).toBeInTheDocument()
    expect(screen.getByText(/^Metri:/)).toBeInTheDocument()
    answers['/api/exercise-templates'] = templates
  })

  it('says how to choose the first weight only without a previous one', async () => {
    backend()
    const first = open()
    expect(await screen.findByText(/Primo peso: parti leggero/)).toBeInTheDocument()
    first.unmount()

    saveActive(null)
    answers['/api/last-sets'] = [
      {
        templateId: 'T1',
        workoutId: 'w',
        startTime: '2026-12-20T18:00:00Z',
        sets: [{ ...set, exerciseIndex: 0, setIndex: 0, rpe: null }],
      },
    ]
    backend()
    open()
    await screen.findByRole('button', { name: 'Serie 1 fatta' })
    expect(screen.queryByText(/Primo peso/)).not.toBeInTheDocument()
    answers['/api/last-sets'] = []
  })

  it('asks once before saving ticked sets without a weight', async () => {
    const fake = backend(null)
    open()
    await screen.findByRole('button', { name: 'Serie 1 fatta' })
    await userEvent.clear(screen.getByRole('textbox', { name: 'Serie 1: peso (kg)' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Serie 2: peso (kg)' }), '{selectall}0')
    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Serie 2 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    expect(screen.getByText(/Senza peso o con 0 kg: .+ serie 1, .+ serie 2\. Termino\?/)).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Sì, termina' })).not.toHaveClass('btn-danger')
    expect(readOutbox()).toHaveLength(0)
    expect(puts(fake)).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    expect(readActive()).toBeNull()
    expect(readOutbox()).toHaveLength(1)
  })

  it('lets a field and its unit take their own line, so a value is not cut', async () => {
    const fs = await vi.importActual<{ readFileSync: (path: string, encoding: 'utf8') => string }>('node:fs')
    const css = fs.readFileSync('src/shared/shared.css', 'utf8')
    expect(css).toMatch(/\.live-values \{[^}]*flex-wrap: wrap/)
    expect(css).toMatch(/\.live-value \{[^}]*flex: 1 1 72px;[^}]*flex-direction: column/)
  })

  it('asks before discarding', async () => {
    backend()
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Scarta allenamento' }))
    expect(readActive()).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Sì, scartalo' }))
    expect(readActive()).toBeNull()
  })

  it('warns before a logout that would lose a workout', async () => {
    queue('id-logout')
    const fake = backend()
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    render(
      <AuthGate>
        <LogoutButton />
      </AuthGate>,
    )
    await userEvent.click(await screen.findByRole('button', { name: /Esci/ }))
    expect(confirm).toHaveBeenCalled()
    await waitFor(() => expect(fake.mock.calls.some(([url]) => url === '/api/logout')).toBe(false))
    expect(readOutbox()).toHaveLength(1)
  })
})

describe('deleting a workout', () => {
  it('is offered only for workouts of Ghisa', async () => {
    const summary = (source: string) => ({
      id: 'w-1',
      title: 'Spinta',
      startTime: '2026-12-29T18:00:00Z',
      durationMinutes: 60,
      exercises: 0,
      sets: 0,
      volumeKg: 0,
      source,
    })
    answers['/api/workouts/w-1'] = { summary: summary('HEVY'), sets: [] }
    backend()
    const hevy = open('/allenamenti/w-1')
    expect(await screen.findByText('Durata')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Elimina allenamento' })).toBeNull()
    hevy.unmount()
    clearApiCache()

    answers['/api/workouts/w-1'] = { summary: summary('GHISA'), sets: [] }
    const fake = backend()
    open('/allenamenti/w-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))
    await waitFor(() =>
      expect(fake.mock.calls.some(([url, init]) => url === '/api/workouts/w-1' && init?.method === 'DELETE')).toBe(
        true,
      ),
    )
  })
})
