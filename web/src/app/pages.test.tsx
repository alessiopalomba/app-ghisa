import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExercisesPage, filterExercises } from '../features/exercises/pages/ExercisesPage'
import { groupByExercise } from '../features/history/model/workoutEdit'
import { availableKeys } from '../features/history/pages/MeasurementsPage'
import { pivotByWeek } from '../features/history/pages/MusclesPage'
import { WorkoutsPage } from '../features/history/pages/WorkoutsPage'
import type { ExerciseSummary, MuscleVolume, Overview, SetItem } from '../shared/types/types'
import { App } from './App'

const exercise = (templateId: string, title: string, primaryMuscleGroup: string | null): ExerciseSummary => ({
  templateId,
  title,
  primaryMuscleGroup,
  secondaryMuscleGroups: [],
  sessions: 1,
  maxWeightKg: 0,
  bestOneRepMaxKg: 0,
  totalVolumeKg: 0,
  lastDone: '2026-11-02',
})

describe('pure helpers of the pages', () => {
  it('filters exercises by text and muscle', () => {
    const list = [
      exercise('a', 'Squat (Barbell)', 'quadriceps'),
      exercise('b', 'Leg Press', 'quadriceps'),
      exercise('c', 'Plank', null),
    ]
    expect(filterExercises(list, 'squat', 'all').map((e) => e.templateId)).toEqual(['a'])
    expect(filterExercises(list, '', 'quadriceps')).toHaveLength(2)
    expect(filterExercises(list, '', 'none').map((e) => e.templateId)).toEqual(['c'])
    expect(filterExercises(list, '  ', 'all')).toHaveLength(3)
    expect(filterExercises(list, 'zzz', 'all')).toEqual([])
  })

  it('pivots muscle rows into one row per week', () => {
    const rows: MuscleVolume[] = [
      { muscleGroup: 'quadriceps', weekStart: '2026-11-09', sets: 2, volumeKg: 945 },
      { muscleGroup: 'hamstrings', weekStart: '2026-11-02', sets: 1, volumeKg: 400 },
      { muscleGroup: 'quadriceps', weekStart: '2026-11-02', sets: 2, volumeKg: 1000 },
    ]
    const { data, muscles } = pivotByWeek(rows, 'sets')
    expect(muscles).toEqual(['quadriceps', 'hamstrings'])
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({ hamstrings: 1, quadriceps: 2 })
    expect(data[1]).toMatchObject({ quadriceps: 2 })
    expect(data[1]).not.toHaveProperty('hamstrings')
    expect(pivotByWeek(rows, 'volumeKg').data[0]).toMatchObject({ quadriceps: 1000 })
  })

  it('ranks muscles by total sets and folds everything past the seventh into one other column', () => {
    const rows: MuscleVolume[] = []
    for (let i = 0; i < 9; i++) {
      rows.push({ muscleGroup: `m${i}`, weekStart: '2026-11-02', sets: 20 - i, volumeKg: 100 })
      rows.push({ muscleGroup: `m${i}`, weekStart: '2026-11-09', sets: 1, volumeKg: 50 })
    }
    const { data, muscles } = pivotByWeek(rows, 'volumeKg')
    expect(muscles).toEqual(['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', '__other'])
    expect(data[0]).toMatchObject({ m0: 100, __other: 200 })
    expect(data[1]).toMatchObject({ __other: 100 })
    expect(data[0]).not.toHaveProperty('m7')
    expect(pivotByWeek(rows, 'sets').muscles).toEqual(muscles)
    expect(pivotByWeek(rows.slice(0, 14), 'sets').muscles).toEqual(['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'])
  })

  it('groups the sets of a workout by exercise, in order', () => {
    const set = (exerciseIndex: number, setIndex: number): SetItem => ({
      exerciseIndex,
      templateId: `t${exerciseIndex}`,
      exerciseTitle: `E${exerciseIndex}`,
      setIndex,
      type: 'normal',
      weightKg: 10,
      reps: 5,
      durationSeconds: null,
      distanceMeters: null,
      rpe: null,
      completedAt: null,
    })
    const groups = groupByExercise([set(1, 1), set(0, 0), set(1, 0)])
    expect(groups.map((g) => g.index)).toEqual([0, 1])
    expect(groups[1].sets.map((s) => s.setIndex)).toEqual([0, 1])
    expect(groups[1].title).toBe('E1')
  })

  it('lists measurement names with weight first', () => {
    expect(
      availableKeys([
        { date: 'd', values: { waist: 85 } },
        { date: 'e', values: { weight_kg: 80, waist: 84 } },
      ]),
    ).toEqual(['weight_kg', 'waist'])
  })
})

const overview: Overview = {
  workouts: 2,
  sets: 10,
  totalVolumeKg: 2345,
  averageWorkoutsPerWeek: 1.5,
  lastWorkout: '2026-11-09T18:00:00Z',
  weeks: [{ weekStart: '2026-11-02', workouts: 1, sets: 4, volumeKg: 1400, durationMinutes: 55 }],
  routines: [{ routineId: 'r1', title: 'Lower', sessions: 2, averageGapDays: 7 }],
}

function mockApi(routes: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string) =>
      path in routes
        ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(routes[path]) })
        : Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) }),
    ),
  )
}

describe('App', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the overview numbers and navigates to another section', async () => {
    mockApi({ '/api/overview': overview, '/api/workouts': [], '/api/exercises': [] })
    render(
      <MemoryRouter initialEntries={['/panoramica']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Allenamenti', { selector: '.kpi-label' })).toBeInTheDocument()
    expect(screen.getByText('2.345 kg')).toBeInTheDocument()
    expect(screen.getByText('ogni 7 giorni')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Esercizi' }))
    expect(await screen.findByText(/Nessun esercizio ancora/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Apri le schede' })).toHaveAttribute('href', '/schede')
  })

  it('says so when the backend does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Failed to fetch'))),
    )
    render(
      <MemoryRouter initialEntries={['/panoramica']}>
        <App />
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0))
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Ghisa non risponde')
  })

  it('shows a clear message for an unknown workout', async () => {
    mockApi({})
    render(
      <MemoryRouter initialEntries={['/allenamenti/nope']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'Allenamento non trovato' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna agli allenamenti' })).toHaveAttribute('href', '/allenamenti')
  })
})

describe('workout history', () => {
  it('groups entries by month, shows six first, then focuses the first newly shown entry', async () => {
    const workouts = Array.from({ length: 8 }, (_, index) => ({
      id: `w${index + 1}`,
      title: `Workout ${index + 1}`,
      routineId: null,
      startTime: new Date(Date.UTC(2026, index < 7 ? 10 : 9, 30 - index)).toISOString(),
      durationMinutes: 45,
      exercises: 4,
      sets: 12,
      volumeKg: 1200,
    }))
    mockApi({ '/api/workouts': workouts })
    render(
      <MemoryRouter>
        <WorkoutsPage />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'novembre 2026' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /^Workout/ })).toHaveLength(6)
    await userEvent.click(screen.getByRole('button', { name: 'Mostra tutte' }))
    expect(screen.getAllByRole('link', { name: /^Workout/ })).toHaveLength(8)
    expect(screen.getByRole('link', { name: 'Workout 7' })).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'ottobre 2026' })).toBeInTheDocument()
  })
})

describe('exercise list', () => {
  it('uses the Italian exercise name and leaves the guide action on the detail page', async () => {
    mockApi({
      '/api/exercises': [{ ...exercise('gx-squat', 'Squat (Barbell)', 'quadriceps'), sessions: 3, maxWeightKg: 80 }],
    })
    render(
      <MemoryRouter>
        <ExercisesPage />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: /Squat con bilanciere/ })).toBeInTheDocument()
    expect(screen.queryByText('Squat (Barbell)')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Come si fa/ })).not.toBeInTheDocument()
  })
})
