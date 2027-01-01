import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LiveWorkoutPage } from '../features/live-workout/pages/LiveWorkoutPage'
import { RoutineEditor } from '../features/routines/components/RoutineEditor'
import { italianName } from '../shared/format/exerciseNames'
import { clearApiCache } from '../shared/hooks/useApi'
import { FUNDAMENTALS } from '../shared/model/basicExercises'
import type { LiveSet } from '../shared/model/workout'
import { keepOffline } from '../shared/offline/keepOffline'
import { guidePath, isKept, keepCopy, readCopy } from '../shared/offline/offlineCopy'
import { clearWorkouts, saveActive } from '../shared/offline/workoutStore'
import type { ExerciseGuide, ExerciseTemplate, OwnRoutine } from '../shared/types/types'
import { AddExercise } from '../shared/ui/AddExercise'
import { ExerciseName } from '../shared/ui/ExerciseName'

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
    import.meta.glob<{ id: string; title: string }[]>('../../../backend/src/main/resources/catalog/exercises.json', {
      eager: true,
      import: 'default',
    }),
  )[0]

/** The picker is a sheet: it opens from its button. */
const picker = async (props: Partial<Parameters<typeof AddExercise>[0]> = {}) => {
  render(<AddExercise templates={catalogue} onAdd={() => {}} {...props} />)
  await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un esercizio' }))
}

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
    await picker({ onAdd: add })
    const search = screen.getByRole('searchbox')
    await userEvent.type(search, 'bench')
    expect(screen.getByText('Nessun esercizio con questo nome.')).toBeInTheDocument()
    await userEvent.clear(search)
    await userEvent.type(search, 'distensioni')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Panca piana con bilanciere' }))
    expect(add).toHaveBeenCalledWith(catalogue[0])

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un esercizio' }))
    const again = screen.getByRole('searchbox')
    await userEvent.selectOptions(screen.getByLabelText('Muscolo'), 'Quadricipiti')
    expect(screen.getByRole('button', { name: 'Aggiungi Squat con bilanciere' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Panca/ })).not.toBeInTheDocument()
    await userEvent.type(again, 'panca')
    expect(screen.getByText('Nessun esercizio con questo nome e muscolo.')).toBeInTheDocument()
  })

  it('still works with a copy kept before the catalogue, without the new fields', async () => {
    const { selectable: _s, aliases: _a, ...old } = catalogue[0]
    await picker({ templates: [old as ExerciseTemplate] })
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

describe('picker sheet', () => {
  it('opens on the search field and gives the focus back with «Chiudi» or Esc', async () => {
    await picker()
    const opener = () => screen.getByRole('button', { name: 'Aggiungi un esercizio' })
    expect(screen.getByRole('dialog', { name: 'Aggiungi un esercizio' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener()).toHaveFocus()
    await userEvent.click(opener())
    // What the browser sends for Esc.
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener()).toHaveFocus()
  })

  it('says how many were found', async () => {
    await picker()
    await userEvent.type(screen.getByRole('searchbox'), 'panca')
    expect(screen.getByRole('status')).toHaveTextContent('1 risultato')
    await userEvent.type(screen.getByRole('searchbox'), 'zz')
    expect(screen.getByRole('status')).toHaveTextContent('Nessun esercizio con questo nome.')
  })

  it('names the buttons in Italian for a linked exercise of Hevy', async () => {
    await picker({ templates: [template('gx-squat', 'Squat (Barbell)')] })
    await userEvent.type(screen.getByRole('searchbox'), 'squat')
    const it = italianName('Squat (Barbell)')!
    expect(screen.getByRole('button', { name: `Come si fa: ${it}` })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Aggiungi ${it}` })).toBeInTheDocument()
  })

  it('shows thirty more at a time, and moves to the first new one', async () => {
    await picker({ templates: Array.from({ length: 65 }, (_, i) => template(`gx-${i}`, `Curl ${100 + i}`)) })
    await userEvent.selectOptions(screen.getByLabelText('Muscolo'), 'Petto')
    const shown = () => screen.getAllByRole('button', { name: /^Aggiungi Curl/ })
    expect(shown()).toHaveLength(30)
    await userEvent.click(screen.getByRole('button', { name: 'Mostra altri 30' }))
    expect(shown()).toHaveLength(60)
    expect(screen.getByRole('button', { name: 'Come si fa: Curl 130' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Mostra altri 5' }))
    expect(shown()).toHaveLength(65)
    expect(screen.queryByRole('button', { name: /^Mostra altri/ })).not.toBeInTheDocument()
  })

  it('moves to the new box of a routine after adding', async () => {
    render(
      <MemoryRouter>
        <RoutineEditor
          mode="own"
          templates={catalogue}
          original={{ id: 'r', title: 'Spinta', folder: null, updatedAt: '', exercises: [] }}
          onSaved={() => {}}
        />
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un esercizio' }))
    await userEvent.type(screen.getByRole('searchbox'), 'squat')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Squat con bilanciere' }))
    const box = screen.getByRole('region', { name: 'Squat con bilanciere' })
    expect(within(box).getByRole('button', { expanded: true })).toHaveFocus()
  })
})

describe('picker order', () => {
  const titles = () =>
    within(screen.getByRole('dialog'))
      .getAllByRole('button', { name: /^Aggiungi / })
      .map((b) => b.getAttribute('aria-label'))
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
    await picker({ templates: list })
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

  it('does not put a fundamental found by another name above a title', async () => {
    await picker({
      templates: [
        template(FUNDAMENTALS[0], 'Panca piana', { aliases: ['spinta squat'] }),
        template('gx-wall', 'Wall squat'),
      ],
    })
    await userEvent.type(screen.getByRole('searchbox'), 'squat')
    expect(titles()).toEqual(['Aggiungi Wall squat', 'Aggiungi Panca piana'])
  })

  it('keeps the order with the muscle alone, and puts other names last', async () => {
    await picker({ templates: list.slice(40) })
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
    const styles = fs.readFileSync('src/shared/shared.css', 'utf8')
    const rule = /\.list-rows \.guide-btn \{\s*position: relative;\s*z-index: 1;/
    expect(styles).toMatch(rule)
  })
})

describe('«Come si fa»', () => {
  it('says that it needs the network when it is not on the phone', async () => {
    offline()
    await picker()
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
    await picker()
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
    expect(screen.queryByRole('dialog', { name: /^Come si fa/ })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Aggiungi un esercizio' })).toBeInTheDocument()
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
