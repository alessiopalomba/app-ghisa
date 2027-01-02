import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DayTimes } from '../../features/profile/components/DayTimes'
import { ResetData } from '../../features/profile/components/ResetData'
import { OwnRoutinePage } from '../../features/routines/pages/OwnRoutinePage'
import { SetupCard, SetupRow } from '../../shared/ui/Setup'
import { SetupPage } from './SetupPage'

const profile = {
  goal: null,
  birthYear: null,
  sex: null,
  heightCm: null,
  trainingYears: null,
  daysPerWeek: null,
  minutesPerSession: null,
  equipment: null,
  healthNotes: null,
  preferences: null,
}
const filled = { ...profile, birthYear: 1990, sex: 'MALE', heightCm: 180, trainingYears: 3, equipment: 'manubri' }

/** An invented backend: empty unless said otherwise. */
function backend(over: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {
    '/api/profile': profile,
    '/api/nutrition/goal': { goal: null, targets: null, missing: [], notes: [] },
    '/api/day-times': { wakeTime: null, meals: [] },
    '/api/week/schedule': { sessions: [] },
    '/api/week/morning': { exercises: [] },
    '/api/injuries': [],
    '/api/supplements': [],
    '/api/workouts': [],
    '/api/own-routines': [],
    '/api/account/data': { empty: true },
    ...over,
  }
  const fetch = vi.fn((path: string, init?: RequestInit) => {
    const route = path.split('?')[0]
    if (init?.method === 'PUT') data[route] = JSON.parse(String(init.body))
    if (init?.method === 'POST') return Promise.resolve(new Response(null, { status: 204 }))
    const body = data[route]
    return Promise.resolve(new Response(JSON.stringify(body ?? []), { status: body === undefined ? 404 : 200 }))
  })
  vi.stubGlobal('fetch', fetch)
  const sent = (method: string, route: string) =>
    fetch.mock.calls.filter(([p, i]) => i?.method === method && p.split('?')[0] === route).map(([, i]) => i!.body)
  return { fetch, sent }
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

const open = (
  at: string | { pathname: string; state: unknown },
  element: React.ReactNode = <SetupPage />,
  path = '/guida/:passo?',
) =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        <Route path={path} element={element} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  )
const where = () => screen.getByTestId('where').textContent

afterEach(() => vi.unstubAllGlobals())

describe('first start', () => {
  it('opens the setup by itself for a user with nothing, only once', async () => {
    backend()
    const first = open('/', <SetupRow />, '/')
    await waitFor(() => expect(where()).toBe('/guida'))
    first.unmount()

    localStorage.setItem('ghisa.setup.step', 'profilo')
    open('/', <SetupRow />, '/')
    expect(await screen.findByText('Completa il profilo')).toBeInTheDocument()
    expect(where()).toBe('/')
  })

  it('shows one line that can be closed to a user with data, who is not taken away', async () => {
    backend({ '/api/account/data': { empty: false } })
    const user = userEvent.setup()
    const first = open('/', <SetupRow />, '/')
    expect(await screen.findByText('Mancano 4 passi')).toBeInTheDocument()
    expect(where()).toBe('/')
    await user.click(screen.getByRole('button', { name: "Chiudi l'avviso" }))
    expect(screen.queryByText('Completa il profilo')).not.toBeInTheDocument()
    first.unmount()

    open('/', <SetupRow />, '/')
    await waitFor(() => expect(screen.queryByText('Completa il profilo')).not.toBeInTheDocument())
  })

  it('says nothing while the data cannot be read', async () => {
    const { fetch } = backend({ '/api/day-times': undefined })
    open('/', <SetupRow />, '/')
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByText('Completa il profilo')).not.toBeInTheDocument()
    expect(where()).toBe('/')
  })
})

describe('the card on Profilo', () => {
  it('lists what is done, what is missing and what is optional', async () => {
    backend({ '/api/profile': filled })
    open('/profilo', <SetupCard />, '/profilo')
    const card = await screen.findByRole('list')
    expect(within(card).getByRole('link', { name: /Il tuo profilo/ })).toHaveTextContent('Fatto')
    expect(within(card).getByRole('link', { name: /Sveglia e pasti/ })).toHaveTextContent("Indica l'ora della sveglia")
    expect(within(card).getByRole('link', { name: /Integratori/ })).toHaveTextContent('Facoltativo')
    expect(screen.getByRole('link', { name: 'Continua la configurazione' })).toHaveAttribute('href', '/guida')
  })

  it('goes away when nothing required is missing', async () => {
    const { fetch } = backend({
      '/api/profile': filled,
      '/api/nutrition/goal': { goal: { goal: 'CUT' } },
      '/api/week/schedule': { sessions: [{ kind: 'RUN' }] },
      '/api/day-times': { wakeTime: '07:00', meals: [{ name: 'Pranzo', time: '13:00' }] },
    })
    open('/profilo', <SetupCard />, '/profilo')
    await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThanOrEqual(7))
    expect(screen.queryByText('Completa il profilo')).not.toBeInTheDocument()
  })
})

describe('the guided setup', () => {
  it('shows what the interview already saved, in the profile step', async () => {
    backend({ '/api/profile': { ...profile, equipment: 'Palestra completa', trainingYears: 3 } })
    open('/guida/profilo')
    expect(await screen.findByLabelText(/Attrezzatura/)).toHaveValue('Palestra completa')
    expect(screen.getByLabelText(/Anni di allenamento/)).toHaveValue(3)
    expect(screen.getByText(/mancano: anno di nascita, sesso, altezza\./)).toBeInTheDocument()
  })

  it('starts from the first thing missing, moves on and remembers where one stopped', async () => {
    backend({ '/api/profile': { ...filled, allergies: 'Nessuna' } })
    const user = userEvent.setup()
    const first = open('/guida')
    expect(await screen.findByRole('heading', { level: 1, name: 'Il tuo obiettivo' })).toBeInTheDocument()
    expect(screen.getByText('Passo 3 di 7')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Salta per ora' }))
    expect(where()).toBe('/guida/allenamento')
    await user.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(where()).toBe('/guida/obiettivo')
    await user.click(screen.getByRole('button', { name: /^Passo 5:/ }))
    expect(where()).toBe('/guida/orari')
    first.unmount()

    open('/guida')
    await waitFor(() => expect(where()).toBe('/guida/orari'))
  })

  it('opens with the coach interview for a user with nothing', async () => {
    backend()
    open('/guida')
    expect(await screen.findByRole('heading', { level: 1, name: 'Ciao, sono il tuo coach' })).toBeInTheDocument()
    expect(where()).toBe('/guida/coach')
  })

  it('asks for the profile in an open form, and saves it there', async () => {
    const { sent } = backend()
    const user = userEvent.setup()
    open('/guida/profilo')
    await user.type(await screen.findByLabelText(/Altezza/), '175')
    await user.click(screen.getByRole('button', { name: 'Salva il profilo' }))
    await waitFor(() => expect(sent('PUT', '/api/profile')).toHaveLength(1))
  })

  it('saves wake-up and meals, then puts the morning routine in «Oggi»', async () => {
    const { sent } = backend({ '/api/week/morning': { exercises: [{ name: 'Plank' }] } })
    const user = userEvent.setup()
    open('/guida/orari')
    // The suggestions are only proposed: nothing is saved before «Salva».
    expect(await screen.findByLabelText('Sveglia')).toHaveValue('07:00')
    await user.click(screen.getByRole('button', { name: 'Togli Cena' }))
    await user.click(screen.getByRole('button', { name: 'Salva gli orari' }))
    await waitFor(() => expect(sent('PUT', '/api/day-times')).toHaveLength(1))
    expect(JSON.parse(String(sent('PUT', '/api/day-times')[0]))).toEqual({
      wakeTime: '07:00',
      meals: [
        { name: 'Colazione', time: '07:30' },
        { name: 'Pranzo', time: '13:00' },
      ],
    })
    expect(await screen.findByRole('button', { name: 'Avanti' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /in «Oggi» alle 07:00/ }))
    expect(await screen.findByText('La routine del mattino è già in «Oggi».')).toBeInTheDocument()
    const body = JSON.parse(String(sent('PUT', '/api/week/schedule')[0]))
    expect(body.sessions).toMatchObject([{ kind: 'MORNING', time: '07:00', weekday: null }])
  })

  it('offers one button in the training step, and the routine by hand one link away', async () => {
    backend()
    open('/guida/allenamento')
    expect(await screen.findByRole('button', { name: 'Prepara tutto' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crea una scheda a mano' })).toHaveAttribute('href', '/schede/mie/nuova')
  })

  it.each(['mattino', 'integratori', 'obiettivo'])('opens the step «%s»', async (step) => {
    backend({ '/api/supplements/catalog': [] })
    open(`/guida/${step}`)
    expect(await screen.findByRole('button', { name: 'Salta per ora' })).toBeInTheDocument()
  })

  it('ends with what is still missing', async () => {
    backend({ '/api/profile': filled })
    const user = userEvent.setup()
    open('/guida/integratori')
    await user.click(await screen.findByRole('button', { name: 'Salta per ora' }))
    expect(await screen.findByRole('link', { name: 'Sveglia e pasti' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Il tuo profilo' })).not.toBeInTheDocument()
    expect(localStorage.getItem('ghisa.setup.step')).toBe('done')
  })
})

describe('meal times on Profilo', () => {
  it('reads them, and a change can be cancelled', async () => {
    const { sent } = backend({ '/api/day-times': { wakeTime: null, meals: [{ name: 'Merenda', time: '16:30:00' }] } })
    const user = userEvent.setup()
    open('/profilo', <DayTimes />, '/profilo')
    expect(await screen.findByText('16:30')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Modifica' }))
    await user.click(screen.getByRole('button', { name: 'Aggiungi un pasto' }))
    await user.click(screen.getByRole('button', { name: 'Salva gli orari' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ogni pasto ha un nome e un orario.')
    await user.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.getByText('Merenda')).toBeInTheDocument()
    expect(sent('PUT', '/api/day-times')).toHaveLength(0)
  })
})

describe('guidance inside the steps', () => {
  it('marks what the profile needs, says what is missing and folds the rest away', async () => {
    backend({ '/api/profile': { ...filled, equipment: null } })
    const user = userEvent.setup()
    open('/guida/profilo')
    expect(await screen.findByText('Per completare il passo mancano: attrezzatura.')).toBeInTheDocument()
    expect(screen.getByLabelText('Preferenze')).not.toBeVisible()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    await user.type(screen.getByLabelText(/Attrezzatura/), 'manubri')
    expect(screen.queryByText(/Per completare il passo/)).not.toBeInTheDocument()
  })

  it('confirms the saved routine and keeps Hevy folded', async () => {
    backend({ '/api/own-routines': [{ id: 'r', title: 'A' }] })
    render(
      <MemoryRouter initialEntries={[{ pathname: '/guida/allenamento', state: { saved: 'Scheda «A» salvata.' } }]}>
        <Routes>
          <Route path="/guida/:passo?" element={<SetupPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText(/Scheda «A» salvata. Ora mettila in un giorno/)).toBeInTheDocument()
    expect(screen.getByText('Hai già Hevy?')).toBeInTheDocument()
  })

  it('has the only routine already chosen for a new session', async () => {
    backend({ '/api/own-routines': [{ id: 'r', title: 'Spinta', exercises: [] }], '/api/routines': [] })
    const user = userEvent.setup()
    open('/guida/allenamento')
    await user.click(await screen.findByRole('button', { name: 'Aggiungi il primo allenamento' }))
    expect(screen.getByLabelText('Quale scheda')).toHaveValue('r')
  })

  it('comes back to the step after a new routine, also with «Annulla»', async () => {
    backend({ '/api/exercise-templates': [{ id: 't', title: 'Squat', custom: false }] })
    const user = userEvent.setup()
    open(
      { pathname: '/schede/mie/nuova', state: { back: '/guida/allenamento' } },
      <OwnRoutinePage />,
      '/schede/mie/:id',
    )
    expect(await screen.findByText('Guida, passo 4')).toBeInTheDocument()
    await user.click(await screen.findByRole('link', { name: 'Annulla' }))
    expect(where()).toBe('/guida/allenamento')
  })

  it('says why no routine can be made while there are no exercises', async () => {
    backend({ '/api/exercise-templates': [] })
    open(
      { pathname: '/schede/mie/nuova', state: { back: '/guida/allenamento' } },
      <OwnRoutinePage />,
      '/schede/mie/:id',
    )
    expect(await screen.findByText(/elenco degli esercizi è ancora vuoto/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna alla guida' })).toHaveAttribute('href', '/guida/allenamento')
  })

  it('invites to add the first morning exercise', async () => {
    backend()
    open('/guida/mattino')
    expect(await screen.findByRole('button', { name: 'Aggiungi un esercizio' })).toBeInTheDocument()
  })

  it.each([
    ['obiettivo', 'Peso (kg)'],
    ['integratori', 'Nome'],
  ])('asks before skipping «%s» with something typed', async (step, field) => {
    backend({ '/api/supplements/catalog': [] })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    open(`/guida/${step}`)

    await user.type(await screen.findByLabelText(field), '7')
    await user.click(screen.getByRole('button', { name: 'Salta per ora' }))
    expect(confirm).toHaveBeenCalled()
    expect(where()).toBe(`/guida/${step}`)
    confirm.mockRestore()
  })

  it('says after a reset that everything is gone', async () => {
    backend()
    open('/guida?azzerato')
    expect(await screen.findByText('Tutti i dati sono stati cancellati.')).toBeInTheDocument()
  })

  it('lets one leave even when the phone keeps nothing', async () => {
    backend()
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const first = open('/guida/profilo')
    await screen.findByRole('heading', { level: 1 })
    first.unmount()
    open('/', <SetupRow />, '/')
    expect(await screen.findByText('Completa il profilo')).toBeInTheDocument()
    expect(where()).toBe('/')
    blocked.mockRestore()
  })
})

describe('another tab', () => {
  it('starts again when the data were reset elsewhere', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    window.dispatchEvent(new StorageEvent('storage', { key: 'ghisa.reset', newValue: '1' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }))
    expect(assign).toHaveBeenCalledExactlyOnceWith('/')
  })
})

describe('starting over', () => {
  it('lists what is lost, offers the export and needs the word typed', async () => {
    const { sent } = backend({ '/api/account/export': { food: [] } })
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    localStorage.setItem('ghisa.draft.week', '[]')
    localStorage.setItem('theme', 'dark')
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    const user = userEvent.setup()
    open('/profilo', <ResetData />, '/profilo')

    await user.click(screen.getByRole('button', { name: 'Ricomincia da zero' }))
    expect(screen.getByText(/storico importato da Hevy/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Scarica prima i tuoi dati' }))
    await user.click(await screen.findByRole('button', { name: 'Salva il file sul telefono' }))
    expect(click).toHaveBeenCalledOnce()

    const confirm = screen.getByRole('button', { name: 'Cancella tutti i miei dati' })
    await user.type(screen.getByLabelText(/Per confermare/), 'cancell')
    expect(confirm).toBeDisabled()
    await user.type(screen.getByLabelText(/Per confermare/), 'a')
    await user.click(confirm)

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/guida?azzerato'))
    expect(sent('POST', '/api/account/reset')).toEqual([JSON.stringify({ confirm: 'CANCELLA' })])
    expect(localStorage.getItem('ghisa.draft.week')).toBeNull()
    expect(localStorage.getItem('theme')).toBe('dark')
    click.mockRestore()
  })

  it('says when the export cannot be prepared, and can be closed', async () => {
    backend({ '/api/account/export': undefined })
    const user = userEvent.setup()
    open('/profilo', <ResetData />, '/profilo')
    await user.click(screen.getByRole('button', { name: 'Ricomincia da zero' }))
    await user.click(screen.getByRole('button', { name: 'Scarica prima i tuoi dati' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a preparare il file')
    await user.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.queryByLabelText(/Per confermare/)).not.toBeInTheDocument()
  })
})
