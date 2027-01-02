import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InjuriesPage } from '../features/profile/pages/InjuriesPage'
import { ProfilePage } from '../features/profile/pages/ProfilePage'
import { OwnRoutinePage } from '../features/routines/pages/OwnRoutinePage'
import { sendJson } from '../shared/api/api'
import { todayIso } from '../shared/format/format'
import { confirmLeave } from '../shared/hooks/unsaved'
import { clearApiCache } from '../shared/hooks/useApi'
import { App } from './App'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type Call = { method: string; path: string; body?: string }
/** Answers reads from `routes`; writes answer what `write` gives. */
function backend(routes: Record<string, unknown>, write: () => Promise<Response> = async () => new Response('{}')) {
  const writes: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      // Asking what follows from a save writes nothing (ADR 0035).
      if (init?.method && path !== '/api/linked-changes') {
        writes.push({ method: init.method, path, body: init.body as string })
        return write()
      }
      return Promise.resolve(new Response(JSON.stringify(routes[path] ?? [])))
    }),
  )
  return writes
}
const at = (path: string, page: React.ReactNode) => render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>)

const injury = (id: string, bodyArea: string) => ({
  id,
  bodyArea,
  kind: 'MUSCLE',
  description: null,
  currentCondition: null,
  status: 'ACTIVE',
  muscleGroups: [],
  startedOn: '2026-12-01',
  estimatedRecoveryDays: null,
  estimateSource: null,
  estimateSetOn: null,
  expectedReturnOn: null,
  daysLeft: null,
  resolvedOn: null,
})

describe('switching the injury being edited', () => {
  it('shows the fields of the new one and saves onto it, asking first when something is unsaved', async () => {
    const writes = backend({ '/api/injuries': [injury('a', 'spalla'), injury('b', 'ginocchio')] })
    at('/infortuni', <InjuriesPage />)
    const edits = await screen.findAllByRole('button', { name: 'Modifica' })
    const area = () => screen.getByLabelText('Zona del corpo')
    await userEvent.click(edits[0])
    expect(area()).toHaveValue('spalla')
    await userEvent.type(area(), ' destra')

    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await userEvent.click(edits[1])
    expect(ask).toHaveBeenCalled()
    expect(area()).toHaveValue('spalla destra')

    ask.mockReturnValue(true)
    await userEvent.click(edits[1])
    expect(area()).toHaveValue('ginocchio')
    await userEvent.type(area(), ' sinistro')
    await userEvent.click(screen.getByRole('button', { name: "Salva l'infortunio" }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0].path).toBe('/api/injuries/b')
    expect(JSON.parse(writes[0].body!).bodyArea).toBe('ginocchio sinistro')
  })
})

describe('what is typed survives a reload', () => {
  it('for the profile', async () => {
    backend({ '/api/profile': { goal: 'forza' } })
    const first = at('/profilo', <ProfilePage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.type(screen.getByLabelText('Obiettivo'), ' e fiato')
    first.unmount()
    clearApiCache()
    at('/profilo', <ProfilePage />)
    expect(await screen.findByLabelText('Obiettivo')).toHaveValue('forza e fiato')
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(localStorage.getItem('ghisa.draft.profile')).toBeNull()
  })

  it('but does not overwrite a profile changed meanwhile without saying so', async () => {
    localStorage.setItem('ghisa.draft.profile', JSON.stringify({ form: { goal: 'vecchio' }, base: 'altro' }))
    backend({ '/api/profile': { goal: 'nuovo' } })
    at('/profilo', <ProfilePage />)
    expect(await screen.findByText(/cambiati dopo l'inizio/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salva il profilo' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Usa i dati salvati' }))
    expect(screen.getByLabelText('Obiettivo')).toHaveValue('nuovo')
  })

  it('for an injury, which opens again by itself', async () => {
    backend({ '/api/injuries': [injury('a', 'spalla')] })
    const first = at('/infortuni', <InjuriesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.type(screen.getByLabelText('Zona del corpo'), ' destra')
    first.unmount()
    clearApiCache()
    at('/infortuni', <InjuriesPage />)
    expect(await screen.findByLabelText('Zona del corpo')).toHaveValue('spalla destra')
  })

  it('for a routine', async () => {
    backend({ '/api/own-routines': [own] })
    const first = at('/schede/mie/own-1', editor)
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), ' B')
    first.unmount()
    clearApiCache()
    at('/schede/mie/own-1', editor)
    expect(await screen.findByLabelText('Nome della scheda')).toHaveValue('Forza B')
  })

  it('for the correction of a workout, which opens again by itself', async () => {
    const set = {
      exerciseIndex: 0,
      templateId: 'T0',
      exerciseTitle: 'Panca',
      setIndex: 0,
      type: 'normal',
      weightKg: 40,
      reps: 8,
      durationSeconds: null,
      distanceMeters: null,
      rpe: null,
      completedAt: '2026-12-29T18:05:00Z',
    }
    const summary = {
      id: 'w-1',
      title: 'Spinta',
      routineId: 'r-1',
      startTime: '2026-12-29T18:00:00Z',
      endTime: '2026-12-29T19:00:00Z',
      durationMinutes: 60,
      exercises: 1,
      sets: 1,
      volumeKg: 320,
      source: 'GHISA',
    }
    backend({
      '/api/workouts/w-1': { summary, sets: [set] },
      '/api/exercise-templates': [{ id: 'T0', type: 'weight_reps' }],
      '/api/me': { email: null },
    })
    const first = at('/allenamenti/w-1', <App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica allenamento' }))
    const weight = await screen.findByRole('textbox', { name: 'Serie 1: peso (kg)' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '45')
    first.unmount()
    clearApiCache()
    at('/allenamenti/w-1', <App />)
    expect(await screen.findByRole('textbox', { name: 'Serie 1: peso (kg)' })).toHaveValue('45')
  })
})

const own = {
  id: 'own-1',
  title: 'Forza',
  folder: null,
  sourceHevyId: null,
  updatedAt: '2026-12-29T10:00:00Z',
  exercises: [
    {
      templateId: 'T1',
      title: 'Squat',
      restSeconds: 90,
      notes: null,
      sets: [{ type: 'normal', weightKg: 40, reps: 8, durationSeconds: null, distanceMeters: null }],
    },
  ],
}
const editor = (
  <Routes>
    <Route
      path="/schede/mie/:id"
      element={
        <>
          <Link to="/altrove">via</Link>
          <OwnRoutinePage />
        </>
      }
    />
    <Route path="/altrove" element={<p>altrove</p>} />
    <Route path="/schede" element={<p>elenco</p>} />
  </Routes>
)

describe('drafts kept on the phone', () => {
  it('do not warn when leaving: food, supplements and goal', async () => {
    backend({
      '/api/nutrition/goal': { goal: null, targets: null, missing: [], notes: [] },
      [`/api/nutrition/days/${todayIso()}`]: {
        entries: [],
        totals: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
        targets: null,
      },
      [`/api/supplements/days/${todayIso()}`]: { supplements: [] },
    })
    for (const [path, field] of [
      ['/cibo', 'Grammi'],
      ['/cibo/integratori', 'Nome'],
      ['/cibo/obiettivo', 'Peso (kg)'],
    ]) {
      const page = at(path, <App />)
      if (path === '/cibo') {
        await userEvent.click(await screen.findByRole('button', { name: 'Cerca un alimento' }))
        await userEvent.click(await screen.findByRole('button', { name: 'Scrivi i valori a mano' }))
      }
      if (path === '/cibo/integratori')
        await userEvent.click(await screen.findByRole('button', { name: 'Nuovo integratore' }))
      await userEvent.type(await screen.findByLabelText(field), '5')
      expect(confirmLeave()).toBe(true)
      page.unmount()
    }
  })

  it('does not call a goal stale when it is edited again right after saving', async () => {
    const goal = { goal: 'MAINTAIN', activityFactor: 1.4, weightKg: 70 }
    const view = { goal, targets: null, missing: [], notes: [] }
    backend(
      { '/api/nutrition/goal': view },
      async () => new Response(JSON.stringify({ ...view, goal: { ...goal, weightKg: 71 } })),
    )
    at('/cibo/obiettivo', <App />)
    const weight = () => screen.getByLabelText('Peso (kg)')
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.clear(weight())
    await userEvent.type(weight(), '71')
    await userEvent.click(screen.getByRole('button', { name: /^Salva/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.type(weight(), '5')
    expect(screen.queryByText(/dati salvati sono cambiati/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Salva/ })).toBeEnabled()
  })

  it('confirms a logged food only on its day', async () => {
    const day = { date: todayIso(), entries: [], totals: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, targets: null }
    backend({
      [`/api/nutrition/days/${todayIso()}`]: day,
      [`/api/supplements/days/${todayIso()}`]: { supplements: [] },
    })
    at('/cibo', <App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cerca un alimento' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Scrivi i valori a mano' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Pane')
    for (const label of ['Grammi', 'Calorie', 'Proteine (g)', 'Carboidrati (g)', 'Grassi (g)'])
      await userEvent.type(screen.getByLabelText(label), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))
    expect(await screen.findByText('Salvato nel diario.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Giorno precedente' }))
    expect(screen.queryByText('Salvato nel diario.')).not.toBeInTheDocument()
  })
})

describe('routine values out of limits', () => {
  it('are said under the field, keep the exercise open and block saving', async () => {
    const two = { ...own, exercises: [own.exercises[0], { ...own.exercises[0], title: 'Panca' }] }
    const writes = backend({ '/api/own-routines': [two] })
    at('/schede/mie/own-1', editor)
    const squat = within(await screen.findByRole('region', { name: 'Squat' }))
    const toggle = squat.getByRole('button', { name: /serie/ })
    await userEvent.click(toggle)
    const rest = squat.getByLabelText('Recupero (secondi)')
    await userEvent.clear(rest)
    await userEvent.type(rest, '5000')
    const reps = squat.getByLabelText('Serie 1: ripetizioni')
    await userEvent.clear(reps)
    await userEvent.type(reps, '8.5')

    expect(rest).toHaveValue(5000)
    expect(rest).toHaveAttribute('aria-invalid', 'true')
    expect(squat.getByText('Recupero: scrivi un numero intero da 0 a 3600.')).toBeInTheDocument()
    expect(squat.getByText('Serie 1, ripetizioni: scrivi un numero intero da 0 a 1000.')).toBeInTheDocument()
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Salva scheda' })).toBeDisabled()
    expect(writes).toHaveLength(0)
  })
})

describe('leaving while saving', () => {
  it('says it is still saving, and does not bring the user back', async () => {
    let answer: (response: Response) => void = () => {}
    backend({ '/api/own-routines': [own] }, () => new Promise((resolve) => (answer = resolve)))
    at('/schede/mie/own-1', editor)
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), ' B')
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.click(screen.getByRole('link', { name: 'via' }))
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('Sto ancora salvando'))
    await act(async () => answer(new Response(JSON.stringify(own))))
    expect(screen.getByText('altrove')).toBeInTheDocument()
    expect(localStorage.getItem('ghisa.draft.routine.own-1')).toBeNull()
  })
})

describe('an unreadable answer', () => {
  it('is said in Italian', async () => {
    backend({}, async () => new Response('<html>portale</html>'))
    await expect(sendJson('PUT', '/api/profile', {})).rejects.toThrow('Ghisa ha risposto in modo illeggibile')
  })
})

describe('a form opened by a tap', () => {
  it('is brought into view with its first field focused', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    backend({ '/api/injuries': [injury('a', 'spalla')] })
    at('/infortuni', <InjuriesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    expect(screen.getByLabelText('Zona del corpo')).toHaveFocus()
    expect(scroll).toHaveBeenCalled()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })
})

describe('the confirmation of a save', () => {
  it('is put over the page, not where the form was', async () => {
    backend({ '/api/profile': { goal: 'forza' } })
    at('/profilo', <ProfilePage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva il profilo' }))
    expect((await screen.findByText('Profilo salvato.')).parentElement).toBe(document.body)
  })
})

describe('an injury draft', () => {
  it('goes when the user leaves after being asked, or cancels', async () => {
    backend({ '/api/injuries': [injury('a', 'spalla'), injury('b', 'ginocchio')] })
    at('/infortuni', <InjuriesPage />)
    const edits = await screen.findAllByRole('button', { name: 'Modifica' })
    await userEvent.click(edits[0])
    await userEvent.type(screen.getByLabelText('Zona del corpo'), ' destra')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await userEvent.click(edits[1])
    expect(localStorage.getItem('ghisa.draft.injury.a')).toBeNull()

    await userEvent.type(screen.getByLabelText('Zona del corpo'), ' sinistro')
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(localStorage.getItem('ghisa.draft.injury.b')).toBeNull()
  })
})

describe('the routine editor', () => {
  it('keeps an exercise open while a wrong value is written again', async () => {
    const two = { ...own, exercises: [own.exercises[0], { ...own.exercises[0], title: 'Panca' }] }
    backend({ '/api/own-routines': [two] })
    at('/schede/mie/own-1', editor)
    const squat = within(await screen.findByRole('region', { name: 'Squat' }))
    const toggle = squat.getByRole('button', { name: /serie/ })
    await userEvent.click(toggle)
    const rest = squat.getByLabelText('Recupero (secondi)')
    await userEvent.clear(rest)
    await userEvent.type(rest, '5000')
    await userEvent.clear(rest)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('has nothing to save until something changes', async () => {
    backend({ '/api/own-routines': [own] })
    at('/schede/mie/own-1', editor)
    expect(screen.queryByRole('button', { name: 'Salva scheda' })).not.toBeInTheDocument()
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), ' B')
    expect(await screen.findByRole('button', { name: 'Salva scheda' })).toBeEnabled()
  })

  it('offers the reload of a changed routine in the save bar', async () => {
    backend({ '/api/own-routines': [own] }, async () => new Response('{"message":"Cambiata."}', { status: 409 }))
    at('/schede/mie/own-1', editor)
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), ' B')
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    expect((await screen.findByRole('button', { name: /Ricarica la scheda/ })).closest('.save-bar')).not.toBeNull()
  })
})
