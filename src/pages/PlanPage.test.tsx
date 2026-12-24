import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Plan, PlanProposal } from '../lib/types'
import { PlanPage } from './PlanPage'

const proposal: PlanProposal = {
  title: 'Anno 2027', rationale: 'Blocchi con scarico.', costUsd: 0.1,
  phases: [
    { kind: 'RETURN', name: 'Rientro', weeks: 3, notes: 'Carichi leggeri' },
    { kind: 'ACCUMULATION', name: 'Volume', weeks: 6, notes: null },
  ],
}
const plan: Plan = {
  id: 'p-1', name: 'Anno 2027', goal: 'massa', daysPerWeek: 4, startsOn: '2026-12-01', endsOn: '2027-02-06', status: 'ACTIVE',
  phases: [
    { id: 'f-1', position: 0, kind: 'RETURN', name: 'Rientro', weeks: 3, notes: 'Carichi leggeri', startsOn: '2026-12-01', endsOn: '2026-12-21',
      state: 'ENDED', daysLeft: -2, routineIds: ['r-1', 'r-2'] },
    { id: 'f-2', position: 1, kind: 'ACCUMULATION', name: 'Volume', weeks: 6, notes: null, startsOn: '2026-12-22', endsOn: '2027-02-01',
      state: 'CURRENT', daysLeft: 40, routineIds: [] },
  ],
}

let archiveAnswer: unknown = { folderId: 42, routines: [
  { routineId: 'r-1', title: 'Gambe A', movedOnHevy: true, message: null },
  { routineId: 'r-2', title: 'Spinta', movedOnHevy: false, message: 'Copia salvata, ma Hevy non ha risposto come previsto: riprova tra poco.' },
] }

interface Call { method: string; url: string; body: unknown }

function backend(first: Plan | null) {
  const calls: Call[] = []
  let active = first
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method: init?.method ?? 'GET', url, body })
    let status = 200
    let answer: unknown
    if (url === '/api/plans/active') { status = active ? 200 : 404; answer = active ?? { message: 'No active plan' } }
    else if (url === '/api/plan-proposals') answer = proposal
    else if (url === '/api/plans') { status = 201; answer = plan; active = plan }
    else if (url === '/api/plans/p-1/phases/f-1/archive') answer = archiveAnswer
    return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
  }))
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('plan page', () => {
  it('without a plan asks Claude, lets the user change the phases and creates the plan only on confirmation', async () => {
    const calls = backend(null)
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))

    expect(await screen.findByText('Blocchi con scarico.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/plan-proposals')?.body).toEqual({ daysPerWeek: 4, months: 12, goal: '', request: '' })
    expect(screen.getByText('In tutto 9 settimane.')).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/plans' && c.method === 'POST')).toBe(false)

    await user.clear(screen.getByLabelText('Settimane fase 2'))
    await user.type(screen.getByLabelText('Settimane fase 2'), '8')
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    expect(screen.getByText('In tutto 8 settimane.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crea il piano' }))

    const post = calls.find((c) => c.url === '/api/plans' && c.method === 'POST')!
    expect(post.body).toMatchObject({ name: 'Anno 2027', daysPerWeek: 4, phases: [{ kind: 'ACCUMULATION', name: 'Volume', weeks: 8 }] })
    expect(await screen.findByRole('heading', { name: 'Anno 2027' })).toBeInTheDocument()
  })

  it('does not let the user create a plan the server would refuse', async () => {
    backend(null)
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Chiedi a Claude' }))
    await screen.findByText('Blocchi con scarico.')
    await user.clear(screen.getByLabelText('Settimane fase 2'))
    await user.type(screen.getByLabelText('Settimane fase 2'), '12')
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeEnabled()
    await user.clear(screen.getByLabelText('Nome del piano'))

    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeDisabled()
    await user.type(screen.getByLabelText('Nome del piano'), 'X')
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeDisabled()
  })

  it('shows the active plan with the dates of the phases and a way to make the routines of the ones to come', async () => {
    backend(plan)
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Anno 2027' })).toBeInTheDocument()
    expect(screen.getByText(/4 giorni a settimana/)).toBeInTheDocument()
    expect(screen.getByText('Finita')).toBeInTheDocument()
    expect(screen.getByText('In corso')).toBeInTheDocument()
    expect(screen.getByText(/restano 40 giorni/)).toBeInTheDocument()
    expect(screen.getByText('2 schede create.')).toBeInTheDocument()
    expect(screen.getByText('Nessuna scheda ancora.')).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('href', '/schede/programma?plan=p-1&phase=f-2')
    expect(links[0]).toHaveTextContent('Crea le schede di questa fase')
  })

  it('a new plan over an active one says the old one goes to history', async () => {
    const calls = backend(plan)
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Un piano nuovo' }))

    expect(screen.getByText(/finisce nello storico/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chiedi a Claude' })).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/plans' && c.method === 'POST')).toBe(false)
  })

  it('archives a phase only after the user confirms, and says which routines Hevy moved and which not', async () => {
    const calls = backend(plan)
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Archivia la fase' }))

    expect(screen.getByText(/Salvo la copia di 2 schede e le sposto su Hevy nella cartella «Archivio»/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/archive'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    expect(await screen.findByText('✓ Gambe A: copia salvata e spostata su Hevy')).toBeInTheDocument()
    expect(screen.getByText(/✗ Spinta: Copia salvata, ma Hevy non ha risposto/)).toBeInTheDocument()
    expect(calls.filter((c) => c.url === '/api/plans/p-1/phases/f-1/archive' && c.method === 'POST')).toHaveLength(1)
    expect(screen.getByRole('link', { name: "Vai all'archivio" })).toHaveAttribute('href', '/schede/archivio')
    expect(screen.getByRole('button', { name: 'Riprova ad archiviare' })).toBeInTheDocument()
  })

  it('lets the user cancel, and offers the button only on phases that have routines', async () => {
    const calls = backend(plan)
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    expect(await screen.findAllByRole('button', { name: 'Archivia la fase' })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Archivia la fase' }))
    await user.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByRole('button', { name: 'Archivia la fase' })).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/archive'))).toBe(false)
  })

  it('shows the error when the archive call fails', async () => {
    backend(plan)
    archiveAnswer = { message: 'Le modifiche a Hevy sono spente: attivale in locale con ghisa.write.enabled.' }
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      const archive = url.endsWith('/archive')
      return Promise.resolve({ ok: !archive, status: archive ? 403 : 200, json: () => Promise.resolve(archive ? archiveAnswer : plan) } as Response)
    }))
    const user = userEvent.setup()
    render(<MemoryRouter><PlanPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Archivia la fase' }))
    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Le modifiche a Hevy sono spente')
  })
})
