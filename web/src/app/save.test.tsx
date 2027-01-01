import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProfilePage } from '../features/profile/pages/ProfilePage'
import { AuthGate } from '../shared/api/AuthGate'
import { confirmLeave, useUnsaved } from '../shared/hooks/unsaved'
import { clearWorkouts } from '../shared/offline/workoutStore'
import { App } from './App'

afterEach(() => {
  clearWorkouts()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function Form({ unsaved }: { unsaved: boolean }) {
  useUnsaved(unsaved)
  return (
    <>
      <p>modulo</p>
      <Link to="/altrove">vai</Link>
    </>
  )
}
const router = (unsaved: boolean) =>
  render(
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Form unsaved={unsaved} />} />
        <Route path="/altrove" element={<p>altrove</p>} />
      </Routes>
    </BrowserRouter>,
  )

describe('leaving with unsaved changes', () => {
  it('asks before an in-app link, and stays on a no', async () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    router(true)
    await userEvent.click(screen.getByRole('link', { name: 'vai' }))
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('non salvate'))
    expect(screen.getByText('modulo')).toBeInTheDocument()

    ask.mockReturnValue(true)
    await userEvent.click(screen.getByRole('link', { name: 'vai' }))
    expect(screen.getByText('altrove')).toBeInTheDocument()
  })

  it('does not ask when everything is saved', async () => {
    const ask = vi.spyOn(window, 'confirm')
    router(false)
    await userEvent.click(screen.getByRole('link', { name: 'vai' }))
    expect(ask).not.toHaveBeenCalled()
    expect(screen.getByText('altrove')).toBeInTheDocument()
    expect(confirmLeave()).toBe(true)
  })

  it('holds the page on the back gesture, and warns before closing it', async () => {
    window.history.replaceState({ idx: 1 }, '', '/')
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {})
    router(true)
    window.history.replaceState({ idx: 0 }, '', '/altrove')
    act(() => void window.dispatchEvent(new PopStateEvent('popstate', { state: { idx: 0 } })))
    expect(go).toHaveBeenCalledWith(1)
    expect(screen.getByText('modulo')).toBeInTheDocument()
    // Coming back to the form is not asked again.
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')))
    expect(ask).toHaveBeenCalledTimes(1)

    const closing = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(closing)
    expect(closing.defaultPrevented).toBe(true)
  })
})

describe('profile: read, edit, save', () => {
  it('keeps what was typed when saving fails, and Annulla goes back to reading', async () => {
    let answer: () => Promise<Response> = () =>
      Promise.resolve(new Response(JSON.stringify({ message: 'Disco pieno.' }), { status: 500 }))
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string, init?: RequestInit) =>
        init?.method === 'PUT'
          ? answer()
          : Promise.resolve(new Response(path === '/api/profile' ? '{"goal":"forza"}' : '[]')),
      ),
    )
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    expect(screen.queryByText('Modifiche non salvate')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Obiettivo'), ' e fiato')
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Salva il profilo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Disco pieno.')
    expect(screen.getByLabelText('Obiettivo')).toHaveValue('forza e fiato')

    answer = () => new Promise(() => {})
    await userEvent.click(screen.getByRole('button', { name: 'Salva il profilo' }))
    expect(screen.getByText('Salvataggio…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled()
  })

  it('throws the changes away with Annulla', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) => Promise.resolve(new Response(path === '/api/profile' ? '{"goal":"forza"}' : '[]'))),
    )
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.type(screen.getByLabelText('Obiettivo'), ' e fiato')
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.getByText('forza')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(confirmLeave()).toBe(true)
  })
})

const set = {
  type: 'normal',
  weightKg: 40,
  reps: 8,
  repRangeStart: null,
  repRangeEnd: null,
  distanceMeters: null,
  durationSeconds: null,
}
const exercise = (title: string, templateId: string) => ({
  templateId,
  title,
  supersetId: null,
  restSeconds: 90,
  notes: [],
  sets: [set, set],
})
const answers: Record<string, unknown> = {
  '/api/routines/r-1': {
    id: 'r-1',
    title: 'Spinta',
    updatedAt: '',
    exercises: [exercise('Bench Press', 'T1'), exercise('Squat', 'T2')],
  },
  '/api/exercise-templates': [
    { id: 'T1', title: 'Bench Press', type: 'weight_reps' },
    { id: 'T2', title: 'Squat', type: 'weight_reps' },
  ],
  '/api/me': { login: true, email: 'a@example.com', name: 'A', role: 'USER' },
}
const open = (path: string) => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(new Response(JSON.stringify(answers[url] ?? [])))),
  )
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )
}

describe('live workout', () => {
  it('shows the progress in the header, says it is saved and moves to the next set', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    open('/allenati/r-1')
    const head = (await screen.findByRole('heading', { name: 'Spinta', level: 1 })).closest('header')!
    expect(head).toHaveTextContent('0 di 2 esercizi')
    expect(head).toHaveTextContent('Salvato sul telefono a ogni tocco')

    await userEvent.click(screen.getAllByRole('button', { name: 'Serie 1 fatta' })[0])
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1))
    expect((scroll.mock.contexts[0] as Element).id).toMatch(/-1$/)

    await userEvent.click(screen.getAllByRole('button', { name: 'Serie 2 fatta' })[0])
    expect(head).toHaveTextContent('1 di 2 esercizi')
    // The finish button sits in the fixed bar.
    expect(screen.getByRole('button', { name: 'Termina allenamento' }).closest('.save-bar')).not.toBeNull()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })
})

describe('compact lists', () => {
  it('shows a workout on two lines: the name and the rest under it', async () => {
    answers['/api/workouts'] = [
      {
        id: 'w1',
        title: 'Spinta',
        startTime: '2026-12-01T18:00:00Z',
        durationMinutes: 55,
        exercises: 5,
        sets: 14,
        volumeKg: 5200,
      },
    ]
    open('/allenamenti')
    const row = (await screen.findByRole('link', { name: 'Spinta' })).closest('li')!
    expect(within(row).getByText(/5 esercizi · 14 serie/)).toBeInTheDocument()
  })
})
