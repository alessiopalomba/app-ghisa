import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import { changeSet, startWorkout } from '../../../shared/model/workout'
import { readActive, saveActive } from '../../../shared/offline/workoutStore'
import { RestTimer } from '../components/RestTimer'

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
const exercise = (templateId: string, title: string, restSeconds: number | null) => ({
  templateId,
  title,
  supersetId: null,
  restSeconds,
  notes: [],
  sets: [set],
})
const routine = { id: 'r-1', title: 'Spinta', updatedAt: '', exercises: [exercise('T1', 'Bench Press', 120)] }
const answers: Record<string, unknown> = {
  '/api/me': { login: false, email: null, name: null, role: null },
  '/api/routines/r-1': routine,
  '/api/exercise-templates': [
    { id: 'T1', title: 'Bench Press', type: 'weight_reps' },
    { id: 'T2', title: 'Pull Up', type: 'reps_only' },
  ],
  '/api/last-sets': [],
}

function open() {
  const fake = vi.fn((url: string, _init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(answers[url] ?? []), { status: 200 })),
  )
  vi.stubGlobal('fetch', fake)
  render(
    <MemoryRouter initialEntries={['/allenati/r-1']}>
      <App />
    </MemoryRouter>,
  )
  return fake
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('rest', () => {
  it('lasts as the routine says, 90 seconds when it says nothing, and stops on untick', () => {
    const workout = startWorkout(
      { ...routine, exercises: [exercise('T1', 'a', 120), exercise('T2', 'b', null)] },
      [],
      [],
      'id',
    )
    const at = '2026-12-29T18:00:00.000Z'
    expect(changeSet(workout, 0, 0, { completedAt: at }).restUntil).toBe(Date.parse(at) + 120_000)
    const second = changeSet(workout, 1, 0, { completedAt: at })
    expect(second.restUntil).toBe(Date.parse(at) + 90_000)
    expect(changeSet(second, 1, 0, { completedAt: null }).restUntil).toBeNull()
  })

  it('counts down from the end time, also after time passed with the page asleep', () => {
    vi.useFakeTimers()
    const change = vi.fn()
    const until = Date.now() + 100_000
    render(<RestTimer until={until} onChange={change} />)
    expect(screen.getByRole('timer')).toHaveTextContent('1:40')
    act(() => {
      vi.setSystemTime(Date.now() + 70_000)
      vi.advanceTimersByTime(250)
    })
    expect(screen.getByRole('timer')).toHaveTextContent('0:30')
    act(() => {
      screen.getByRole('button', { name: 'Recupero: 15 secondi in meno' }).click()
    })
    expect(change).toHaveBeenCalledWith(until - 15_000)
    act(() => {
      vi.advanceTimersByTime(40_000)
    })
    expect(screen.getByRole('timer')).toHaveTextContent('Vai!')
    expect(screen.getByText('A schermo bloccato non avvisa.')).toBeInTheDocument()
  })
})

describe('changes to this workout only', () => {
  it('asks when the exercise is chosen, also for sets ticked after opening the list', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Sostituisci esercizio' }))
    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Sostituisci con' }), 'pull')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Trazioni alla sbarra' }))
    expect(screen.getByText('Le serie spuntate di questo esercizio verranno tolte.')).toBeInTheDocument()
    expect(readActive()!.exercises[0].templateId).toBe('T1')
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.getByRole('button', { name: 'Sostituisci esercizio' })).toHaveFocus()
  })

  it('keeps a weight typed and not ticked across a reload', async () => {
    open()
    const weight = await screen.findByRole('textbox', { name: 'Serie 1: peso (kg)' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '45')
    cleanup()
    open()
    expect(await screen.findByRole('textbox', { name: 'Serie 1: peso (kg)' })).toHaveValue('45')
  })

  it('gives a key to the exercises of a workout saved without', async () => {
    const workout = startWorkout(
      { ...routine, exercises: [exercise('T1', 'a', 1), exercise('T2', 'b', 1)] },
      [],
      [],
      'id',
    )
    saveActive({
      ...workout,
      edited: true,
      exercises: workout.exercises.map(({ key: _, ...rest }, i) => ({
        ...rest,
        sets: [{ ...rest.sets[0], weightKg: 10 + i }],
      })) as never,
    })
    render(
      <MemoryRouter initialEntries={['/allenati/r-1']}>
        <App />
      </MemoryRouter>,
    )
    await userEvent.click((await screen.findAllByRole('button', { name: 'Togli esercizio' }))[0])
    expect(screen.getByRole('textbox', { name: 'Serie 1: peso (kg)' })).toHaveValue('11')
  })

  it('keeps the rest running when an older set is unticked', () => {
    const workout = startWorkout(
      { ...routine, exercises: [exercise('T1', 'a', 120), exercise('T2', 'b', 60)] },
      [],
      [],
      'id',
    )
    const first = changeSet(workout, 0, 0, { completedAt: '2026-12-29T18:00:00.000Z' })
    const second = changeSet(first, 1, 0, { completedAt: '2026-12-29T18:03:00.000Z' })
    expect(changeSet(second, 0, 0, { completedAt: null }).restUntil).toBe(second.restUntil)
    expect(changeSet(second, 1, 0, { completedAt: null }).restUntil).toBeNull()
  })

  it('adds a set, replaces after a yes, adds and removes exercises without writing the routine', async () => {
    const fake = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi serie' }))
    expect(readActive()!.exercises[0].sets).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Serie 1 fatta' }))
    expect(screen.getByRole('timer')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sostituisci esercizio' }))
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Sostituisci con' }), 'pull')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Trazioni alla sbarra' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, sostituiscilo' }))
    expect(readActive()!.exercises[0]).toMatchObject({ templateId: 'T2', restSeconds: 120 })
    expect(screen.queryByRole('textbox', { name: 'Serie 1: peso (kg)' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Serie 1 fatta' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /^Come si fa: / })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi esercizio' }))
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Aggiungi un esercizio' }), 'bench')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Bench Press' }))
    expect(readActive()!.exercises.map((e) => e.templateId)).toEqual(['T2', 'T1'])
    expect(screen.getAllByRole('button', { name: /^Come si fa: / })[1]).toHaveFocus()
    await userEvent.click(screen.getAllByRole('button', { name: 'Togli esercizio' })[1])
    expect(readActive()!.exercises).toHaveLength(1)
    expect(fake.mock.calls.some(([url, init]) => url.startsWith('/api/routines') && init?.method != null)).toBe(false)
  })
})
