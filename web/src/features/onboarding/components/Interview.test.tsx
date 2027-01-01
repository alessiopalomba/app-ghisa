import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as auth from '../../../shared/api/AuthGate'
import { join, START, split, suggest, TOPICS, toRequest } from '../../../shared/model/interview'
import { forgetPersonalData } from '../../../shared/offline/offlineCopy'
import type { Profile } from '../../../shared/types/profile'
import type { Session } from '../../../shared/types/types'
import { Interview } from './Interview'

const profile = {
  goal: null,
  birthYear: 1990,
  sex: null,
  heightCm: null,
  trainingYears: null,
  daysPerWeek: null,
  minutesPerSession: null,
  equipment: null,
  healthNotes: 'inventato',
  preferences: null,
  trainingWeekdays: null,
  trainingTime: null,
  allergies: null,
  kitchen: null,
  budget: null,
  foodTastes: null,
} satisfies Profile

const session = (kind: Session['kind'], weekday: number, time: string): Session => ({
  id: `${kind}${weekday}`,
  weekday,
  time,
  kind,
  routineId: null,
  runKind: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
})

function backend(confirm = 204, extra: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {
    '/api/profile': profile,
    '/api/week/schedule': { sessions: [session('RUN', 7, '07:00:00'), session('ROUTINE', 2, '19:00:00')] },
    '/api/nutrition/goal': { goal: null },
    '/api/injuries': [],
    ...extra,
  }
  const fetch = vi.fn((path: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'POST'
        ? path in extra
          ? new Response(JSON.stringify(extra[path]))
          : new Response(null, { status: confirm })
        : new Response(JSON.stringify(data[path.split('?')[0]] ?? {})),
    ),
  )
  vi.stubGlobal('fetch', fetch)
  const writes = () => fetch.mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
  return { writes }
}

function Back() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      gesto indietro
    </button>
  )
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

const open = () =>
  render(
    <MemoryRouter>
      <Interview />
    </MemoryRouter>,
  )
const tap = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { name })

let clock = 0
beforeEach(() => {
  vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1000))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the suggestions', () => {
  it('leaves the runs out of the training days, and takes three days as normal', () => {
    const run = session('RUN', 7, '07:00:00')
    expect(suggest(profile, [run], null, '2026-01-01').weekdays).toEqual([1, 3, 5])
    expect(suggest(profile, [run], null, '2026-01-01').time).toBe('')
    const both = suggest(profile, [run, session('ROUTINE', 2, '19:00:00')], 'CUT', '2026-01-01')
    expect([both.weekdays, both.time, both.goal.picked]).toEqual([[2], '19:00', ['Perdere grasso']])
  })

  it('splits a saved line into choices and own words, and joins it back', () => {
    const choice = split('più panca, Manubri', ['Manubri'])
    expect(choice).toEqual({ picked: ['Manubri'], other: 'più panca' })
    expect(join(choice)).toBe('Manubri, più panca')
    expect(join(split(null, []))).toBeNull()
  })

  it('does not rewrite what the user did not change', () => {
    const saved = { ...profile, goal: '1,5 volte il peso, Più forza', equipment: 'sbarra,anelli, Manubri' }
    const answers = suggest(saved, [], null, '2026-01-01')
    expect(answers.goal.other).toBe('1,5 volte il peso')
    const request = toRequest(saved, answers, { goal: 'yes', session: 'yes' })
    expect([request.profile.goal, request.profile.equipment]).toEqual([saved.goal, saved.equipment])
  })

  it('keeps the kind of an injury already noted for the area', () => {
    const answers = suggest(profile, [], null, '2026-01-01')
    answers.ache = { ...answers.ache, has: 'yes', bodyArea: 'spalla' }
    const noted = { bodyArea: 'Spalla', status: 'ACTIVE', kind: 'TENDON' } as never
    expect(toRequest(profile, answers, { ache: 'yes' }, [noted]).injury?.kind).toBe('TENDON')
    expect(toRequest(profile, answers, { ache: 'yes' }).injury?.kind).toBe('OTHER')
  })

  it('keeps the saved answers of the skipped screens', () => {
    const answers = suggest({ ...profile, allergies: 'Uova' }, [], null, '2026-01-01')
    const request = toRequest({ ...profile, allergies: 'Uova' }, { ...answers, minutes: 30 }, { ...START.done })
    expect(request.profile).toEqual({ ...profile, allergies: 'Uova' })
    expect(request.injury).toBeNull()
  })
})

describe('the coach interview', () => {
  it('saves nothing before «Conferma», then everything in one request', async () => {
    const { writes } = backend()
    open()
    await heading('Ciao, sono il tuo coach')
    expect(screen.getByText(/Non sono un medico/)).toBeInTheDocument()
    await tap('Iniziamo')
    await tap('Più forza')
    await tap('Avanti')
    await heading('Quando ti alleni?')
    expect(screen.getByRole('button', { name: 'Martedì' })).toHaveAttribute('aria-pressed', 'true')
    await tap('Avanti')
    await tap('Salta')
    expect(screen.getByRole('button', { name: 'Avanti' })).toBeDisabled()
    await tap('Sì')
    await tap('Spalla')
    await tap('Avanti')
    await tap('Lattosio')
    await tap('Nessuna')
    expect(screen.getByRole('button', { name: 'Lattosio' })).toHaveAttribute('aria-pressed', 'false')
    await tap('Avanti')
    await tap('Forno')
    await tap('Spesa contenuta')
    await tap('Spesa nella media')
    await tap('Avanti')
    await tap('Salta')
    await heading('Ho capito bene?')
    expect(screen.getAllByText('Saltata: non cambio niente')).toHaveLength(2)
    // From the summary a screen is corrected and comes back to it.
    await tap('Modifica: Giorni')
    await tap('Giovedì')
    await tap('Avanti')
    await heading('Ho capito bene?')
    expect(writes()).toHaveLength(0)

    await tap('Conferma')
    await waitFor(() => expect(writes()).toHaveLength(1))
    const [path, init] = writes()[0]
    expect(path).toBe('/api/interview')
    const body = JSON.parse(String(init!.body))
    expect(body.profile).toMatchObject({
      goal: 'Più forza',
      trainingWeekdays: [2, 4],
      daysPerWeek: 2,
      trainingTime: '19:00',
      minutesPerSession: null,
      allergies: 'Nessuna',
      kitchen: 'Forno',
      budget: 'Spesa nella media',
      healthNotes: 'inventato',
    })
    expect(body.injury).toMatchObject({ bodyArea: 'Spalla', status: 'ACTIVE' })
    await waitFor(() => expect(localStorage.getItem('ghisa.draft.interview')).toBeNull())
  })

  it('keeps what was typed across a reload, until the data are cleared', async () => {
    backend()
    const first = open()
    await heading('Ciao, sono il tuo coach')
    await tap('Iniziamo')
    await userEvent.type(screen.getByRole('textbox', { name: 'Con parole tue' }), 'correre meglio')
    first.unmount()

    const second = open()
    expect(await screen.findByRole('textbox', { name: 'Con parole tue' })).toHaveValue('correre meglio')
    await tap('Indietro')
    await tap('Iniziamo')
    expect(screen.getByRole('textbox', { name: 'Con parole tue' })).toHaveValue('correre meglio')
    second.unmount()

    forgetPersonalData()
    open()
    await heading('Ciao, sono il tuo coach')
  })

  it('does not let a line grow past its limit, choices included', async () => {
    localStorage.setItem(
      'ghisa.draft.interview',
      JSON.stringify({ ...START, at: 1, answers: { goal: { picked: [], other: 'x'.repeat(295) } } }),
    )
    backend()
    open()
    await heading('Cosa vuoi ottenere?')
    await tap('Più forza')
    expect(screen.getByRole('alert')).toHaveTextContent('togli 6 caratteri')
    expect(screen.getByRole('button', { name: 'Avanti' })).toBeDisabled()
  })

  it('goes back one question with the history, not out of the interview', async () => {
    backend()
    render(
      <MemoryRouter initialEntries={['/prima', '/guida/coach']} initialIndex={1}>
        <Interview />
        <Back />
      </MemoryRouter>,
    )
    await heading('Ciao, sono il tuo coach')
    await tap('Iniziamo')
    await tap('Avanti')
    await heading('Quando ti alleni?')
    await tap('gesto indietro')
    await heading('Cosa vuoi ottenere?')
    await tap('gesto indietro')
    await heading('Ciao, sono il tuo coach')
  })

  it('does not take the user back after they left while saving', async () => {
    localStorage.setItem(
      'ghisa.draft.interview',
      JSON.stringify({ ...START, at: 8, done: Object.fromEntries(TOPICS.map((t) => [t.id, 'skip'])) }),
    )
    let answer = (_: Response) => {}
    const { writes } = backend()
    const reads = fetch
    vi.stubGlobal('fetch', (path: string, init?: RequestInit) =>
      init?.method === 'POST' ? new Promise<Response>((resolve) => (answer = resolve)) : reads(path, init),
    )
    render(
      <MemoryRouter initialEntries={['/guida/coach']}>
        <Routes>
          <Route path="/guida/coach" element={<Interview />} />
          <Route path="*" element={<p>altrove</p>} />
        </Routes>
        <Where />
      </MemoryRouter>,
    )
    await heading('Ho capito bene?')
    await tap('Conferma')
    await userEvent.click(screen.getByRole('link', { name: 'Esci dalla guida' }))
    answer(new Response(null, { status: 204 }))
    await waitFor(() => expect(localStorage.getItem('ghisa.setup.interview')).toBe('done'))
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/)
    expect(writes()).toHaveLength(0)
  })

  it('takes a double tap as one', async () => {
    backend()
    open()
    await heading('Ciao, sono il tuo coach')
    vi.mocked(Date.now).mockReturnValue(clock + 1000)
    await tap('Iniziamo')
    await tap('Avanti')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cosa vuoi ottenere?')
  })

  it('keeps the answers when the confirm fails', async () => {
    localStorage.setItem(
      'ghisa.draft.interview',
      JSON.stringify({
        ...START,
        at: 8,
        done: Object.fromEntries(TOPICS.map((t) => [t.id, 'skip'])),
      }),
    )
    backend(500)
    open()
    await heading('Ho capito bene?')
    await tap('Conferma')
    expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato.')
    expect(localStorage.getItem('ghisa.draft.interview')).not.toBeNull()
  })
})

const ADVICE = '/api/interview/advice'
const suggestion = { goals: [], weekdays: [1, 3, 5], time: '18:00', minutes: null }

describe('asking the coach on a step', () => {
  const onDays = () =>
    localStorage.setItem(
      'ghisa.draft.interview',
      JSON.stringify({
        ...START,
        at: 2,
        done: { goal: 'yes' },
        answers: { goal: { picked: ['Più forza'], other: '' } },
      }),
    )

  it('sends what is on screen and changes the answers only when the user applies the suggestion', async () => {
    onDays()
    const { writes } = backend(204, { [ADVICE]: { answer: 'Tre giorni vanno bene.', suggestion, costUsd: 0 } })
    open()
    await heading('Quando ti alleni?')
    await tap('Chiedi al coach')

    expect(await screen.findByText('Tre giorni vanno bene.')).toBeInTheDocument()
    expect(screen.getByText(/non sono un medico né un professionista/)).toBeInTheDocument()
    const body = JSON.parse(String(writes()[0][1]!.body))
    expect(body.step).toBe('DAYS')
    expect(body.answers).toBe('Giorni: Martedì · alle 19:00\nObiettivo: Più forza')
    expect(screen.getByRole('button', { name: 'Lunedì' })).toHaveAttribute('aria-pressed', 'false')

    expect(screen.getByText('Prende il posto di quello che hai scelto qui.')).toBeInTheDocument()
    await tap('Usa la proposta')
    expect(screen.getByRole('region', { name: 'Consiglio del coach' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Lunedì' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Martedì' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByLabelText('A che ora inizi di solito')).toHaveValue('18:00')
    expect(writes().map(([path]) => path)).toEqual([ADVICE])
  })

  it('leaves the answers alone when the suggestion is ignored', async () => {
    onDays()
    backend(204, { [ADVICE]: { answer: 'Ok.', suggestion, costUsd: 0 } })
    open()
    await heading('Quando ti alleni?')
    await tap('Chiedi al coach')
    await screen.findByText('Ok.')
    await tap('Ignora')

    expect(screen.queryByRole('button', { name: 'Usa la proposta' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Martedì' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sends what is on screen at the retry, not what was there at the first try', async () => {
    onDays()
    const { writes } = backend(503)
    open()
    await heading('Quando ti alleni?')
    await tap('Chiedi al coach')
    await screen.findByRole('button', { name: 'Riprova' })
    await tap('Giovedì')
    await tap('Riprova')

    await waitFor(() => expect(writes()).toHaveLength(2))
    expect(JSON.parse(String(writes()[1][1]!.body)).answers).toContain('Giovedì')
  })

  it('keeps the weight goal the user chose when applying a suggestion', async () => {
    localStorage.setItem(
      'ghisa.draft.interview',
      JSON.stringify({ ...START, at: 1, answers: { goal: { picked: ['Perdere grasso', 'Più massa'], other: 'mio' } } }),
    )
    const goals = { goals: ['Più forza'], weekdays: [], time: null, minutes: null }
    backend(204, { [ADVICE]: { answer: 'Ok.', suggestion: goals, costUsd: 0 } })
    open()
    await heading('Cosa vuoi ottenere?')
    await tap('Chiedi al coach')
    await screen.findByText('Ok.')
    await tap('Usa la proposta')

    const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')
    expect([pressed('Perdere grasso'), pressed('Più forza'), pressed('Più massa')]).toEqual(['true', 'true', 'false'])
  })

  it('gives everyone else the fixed advice with its source, and never calls the coach', async () => {
    vi.spyOn(auth, 'useIsAdmin').mockReturnValue(false)
    onDays()
    const principle = {
      step: 'DAYS',
      text: 'Almeno due giorni.',
      source: 'Fonte inventata',
      url: 'https://example.org/',
    }
    const { writes } = backend(204, { '/api/coach/knowledge': [principle, { ...principle, step: 'GOAL', text: 'No' }] })
    open()
    await heading('Quando ti alleni?')
    await userEvent.click(await screen.findByText('Un consiglio'))

    expect(screen.getByText('Almeno due giorni.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Fonte: Fonte inventata (in inglese)' })).toHaveAttribute(
      'href',
      'https://example.org/',
    )
    expect(screen.queryByRole('button', { name: 'Chiedi al coach' })).not.toBeInTheDocument()
    expect(screen.queryByText('No')).not.toBeInTheDocument()
    expect(writes()).toHaveLength(0)
  })
})
