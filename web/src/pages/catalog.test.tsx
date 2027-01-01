import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExerciseName } from '../components/ExerciseName'
import { FUNDAMENTALS } from '../lib/basicExercises'
import { italianName } from '../lib/exerciseNames'
import { keepOffline } from '../lib/keepOffline'
import { guidePath, isKept, keepCopy, readCopy } from '../lib/offlineCopy'
import type { ExerciseGuide, ExerciseTemplate, OwnRoutine } from '../lib/types'
import { clearApiCache } from '../lib/useApi'
import type { LiveSet } from '../lib/workout'
import { clearWorkouts, saveActive } from '../lib/workoutStore'
import { AddExercise } from './AddExercise'
import { LiveWorkoutPage } from './LiveWorkoutPage'

const template = (id: string, title: string, over: Partial<ExerciseTemplate> = {}): ExerciseTemplate => ({
  id,
  title,
  type: 'weight_reps',
  primaryMuscleGroup: 'chest',
  secondaryMuscleGroups: [],
  equipment: 'barbell',
  custom: false,
  selectable: true,
  aliases: [],
  ...over,
})
const catalogue = [
  template('gx-panca', 'Panca piana con bilanciere', { aliases: ['Distensioni su panca'] }),
  template('gx-squat', 'Squat con bilanciere', { primaryMuscleGroup: 'quadriceps' }),
  template('HEVY1', 'Bench Press (Barbell)', { selectable: false }),
]
const guide: ExerciseGuide = {
  id: 'gx-panca',
  title: 'Panca piana con bilanciere',
  description: 'Spinta per il petto.',
  instructions: ['Sdraiati sulla panca.', 'Spingi il bilanciere.'],
  difficulty: 'beginner',
  equipment: ['barbell'],
  attribution: '© MoveKit (https://movekit.com), testo adattato',
}

const catalogueFile = () =>
  Object.values(
    import.meta.glob<{ id: string; title: string }[]>('../../../src/main/resources/catalog/exercises.json', {
      eager: true,
      import: 'default',
    }),
  )[0]

const offline = () => vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
const serve = (answers: Record<string, unknown>) => {
  const fake = vi.fn((url: string) =>
    Promise.resolve(new Response(JSON.stringify(answers[url] ?? []), { status: 200 })),
  )
  vi.stubGlobal('fetch', fake)
  return fake
}

afterEach(() => {
  clearApiCache()
  clearWorkouts()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('exercise picker', () => {
  it('offers only what can be chosen, found by other names and by muscle', async () => {
    const add = vi.fn()
    render(<AddExercise templates={catalogue} onAdd={add} />)
    const search = screen.getByRole('searchbox')
    await userEvent.type(search, 'bench')
    expect(screen.getByText('Nessun esercizio con questo nome.')).toBeInTheDocument()
    await userEvent.clear(search)
    await userEvent.type(search, 'distensioni')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Panca piana con bilanciere' }))
    expect(add).toHaveBeenCalledWith(catalogue[0])

    await userEvent.selectOptions(screen.getByLabelText('Muscolo'), 'Quadricipiti')
    expect(screen.getByRole('button', { name: 'Aggiungi Squat con bilanciere' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Panca/ })).not.toBeInTheDocument()
    await userEvent.type(search, 'panca')
    expect(screen.getByText('Nessun esercizio con questo nome e muscolo.')).toBeInTheDocument()
  })

  it('still works with a copy kept before the catalogue, without the new fields', async () => {
    const { selectable: _s, aliases: _a, ...old } = catalogue[0]
    render(<AddExercise templates={[old as ExerciseTemplate]} onAdd={() => {}} />)
    await userEvent.type(screen.getByRole('searchbox'), 'panca')
    expect(screen.getByRole('button', { name: 'Aggiungi Panca piana con bilanciere' })).toBeInTheDocument()
  })

  it('translates an English title of Hevy, also on a linked exercise of Ghisa', () => {
    render(<ExerciseName title="Squat (Barbell)" />)
    expect(screen.getByText('Squat (Barbell)')).toHaveAttribute('lang', 'en')
    expect(screen.getByText(italianName('Squat (Barbell)')!)).toBeInTheDocument()
  })

  it('renames no title of the catalogue of Ghisa', () => {
    expect(catalogueFile().filter((e) => italianName(e.title) !== undefined)).toEqual([])
  })
})

describe('picker order', () => {
  const titles = () => screen.getAllByRole('button', { name: /^Aggiungi / }).map((b) => b.getAttribute('aria-label'))
  const many = Array.from({ length: 40 }, (_, i) => template(`gx-x${i}`, `Affondo squat ${i}`))
  const list = [
    ...many,
    template('gx-wall', 'Wall squat'),
    template('gx-alias', 'Pistol', { aliases: ['squat a una gamba'] }),
    template('gx-barbell-squat', 'Squat con bilanciere'),
    template('gx-cosacco', 'Squat cosacco'),
    template('gx-goblet', 'Goblet squat'),
    template('gx-dumbbell-goblet-squat', 'Goblet squat con manubrio'),
  ]

  it('puts first what starts with the text, then the fundamentals, then the shorter titles', async () => {
    render(<AddExercise templates={list} onAdd={() => {}} />)
    await userEvent.type(screen.getByRole('searchbox'), 'squat')
    expect(titles().slice(0, 5)).toEqual([
      'Aggiungi Squat con bilanciere',
      'Aggiungi Squat cosacco',
      'Aggiungi Goblet squat con manubrio',
      'Aggiungi Wall squat',
      'Aggiungi Goblet squat',
    ])
    expect(titles()).not.toContain('Aggiungi Pistol')
  })

  it('keeps the order with the muscle alone, and puts other names last', async () => {
    render(<AddExercise templates={list.slice(40)} onAdd={() => {}} />)
    await userEvent.selectOptions(screen.getByLabelText('Muscolo'), 'Petto')
    expect(titles().slice(0, 2)).toEqual(['Aggiungi Squat con bilanciere', 'Aggiungi Goblet squat con manubrio'])
    await userEvent.type(screen.getByRole('searchbox'), 'squat')
    expect(titles().at(-1)).toBe('Aggiungi Pistol')
  })

  it('names only fundamentals that are in the catalogue', () => {
    const ids = new Set(catalogueFile().map((e) => e.id))
    expect(FUNDAMENTALS.filter((id) => !ids.has(id))).toEqual([])
  })
})

describe('«Come si fa» in the exercise list', () => {
  // jsdom has no layout: the rule is read from the file (the stylesheet is not loaded in tests).
  it('is above the link that covers the row', async () => {
    const fs = await vi.importActual<{ readFileSync: (path: string, encoding: 'utf8') => string }>('node:fs')
    const styles = fs.readFileSync('src/styles.css', 'utf8')
    const rule = /\.list-rows \.guide-btn \{\s*position: relative;\s*z-index: 1;/
    expect(styles).toMatch(rule)
  })
})

describe('«Come si fa»', () => {
  it('says that it needs the network when it is not on the phone', async () => {
    offline()
    render(<AddExercise templates={catalogue} onAdd={() => {}} />)
    await userEvent.type(screen.getByRole('searchbox'), 'panca')
    await userEvent.click(screen.getByRole('button', { name: 'Come si fa: Panca piana con bilanciere' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('per scaricarla serve la rete')
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument()
  })

  it('keeps the fundamentals beforehand, for one picked without network', async () => {
    serve({ [guidePath('gx-barbell-squat')]: { ...guide, id: 'gx-barbell-squat' } })
    await keepOffline()
    expect(readCopy(guidePath('gx-barbell-squat'))).toBeDefined()
  })

  const openGuide = async () => {
    render(<AddExercise templates={catalogue} onAdd={() => {}} />)
    await userEvent.type(screen.getByRole('searchbox'), 'panca')
    await userEvent.click(screen.getByRole('button', { name: 'Come si fa: Panca piana con bilanciere' }))
    return screen.findByRole('dialog', { name: 'Come si fa: Panca piana con bilanciere' })
  }

  it('shows text, steps and licence, then gives the focus back', async () => {
    serve({ [guidePath('gx-panca')]: guide })
    const sheet = await openGuide()
    expect(await within(sheet).findByText('Spinta per il petto.')).toBeInTheDocument()
    expect(within(sheet).getAllByRole('listitem')).toHaveLength(2)
    expect(within(sheet).getByText('Attrezzi: Bilanciere')).toBeInTheDocument()
    expect(within(sheet).getByText('Livello: Principiante')).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Licenza CC BY 4.0' })).toHaveAttribute(
      'href',
      expect.stringContaining('creativecommons.org/licenses/by/4.0'),
    )
    await userEvent.click(within(sheet).getByRole('button', { name: 'Chiudi' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Come si fa: Panca piana con bilanciere' })).toHaveFocus()
  })

  it('says when there is no explanation', async () => {
    const empty: ExerciseGuide = {
      ...guide,
      description: null,
      instructions: [],
      difficulty: null,
      equipment: [],
      attribution: null,
    }
    serve({ [guidePath('gx-panca')]: empty })
    const sheet = await openGuide()
    expect(await within(sheet).findByText(/non c.è ancora una spiegazione/)).toBeInTheDocument()
    expect(within(sheet).queryByRole('link')).not.toBeInTheDocument()
  })

  it('opens from the copy on the phone without network', async () => {
    expect(isKept(guidePath('gx-panca'))).toBe(true)
    keepCopy(guidePath('gx-panca'), guide)
    offline()
    const sheet = await openGuide()
    expect(await within(sheet).findByText('Sdraiati sulla panca.')).toBeInTheDocument()
  })

  it('is kept for the exercises of the routines and of the workout under way', async () => {
    const routine = { id: 'r', title: 'Spinta', exercises: [{ templateId: 'gx-panca' }] } as OwnRoutine
    const fake = serve({ '/api/own-routines': [routine], [guidePath('gx-panca')]: guide })
    await keepOffline()
    expect(readCopy(guidePath('gx-panca'))).toEqual(guide)
    fake.mockClear()
    await keepOffline()
    expect(fake).not.toHaveBeenCalledWith(guidePath('gx-panca'))
  })

  it('is downloaded when a workout is on screen', async () => {
    const done: LiveSet = {
      type: 'normal',
      weightKg: 40,
      reps: 8,
      durationSeconds: null,
      distanceMeters: null,
      rpe: null,
      previous: null,
      completedAt: '2027-01-01T18:00:00Z',
    }
    const exercise = { key: 'k', templateId: 'gx-panca', title: guide.title, kind: 'weight_reps', restSeconds: null }
    saveActive({ id: 'w', routineId: 'r', title: 'Spinta', owner: null, exercises: [{ ...exercise, sets: [done] }] })
    serve({ [guidePath('gx-panca')]: guide })
    render(
      <MemoryRouter initialEntries={['/allenati/r']}>
        <Routes>
          <Route path="/allenati/:routineId" element={<LiveWorkoutPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('button', { name: `Come si fa: ${guide.title}` })).toBeInTheDocument()
    await waitFor(() => expect(readCopy(guidePath('gx-panca'))).toEqual(guide))
  })
})
