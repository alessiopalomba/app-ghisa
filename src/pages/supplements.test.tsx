import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { keepCopy, dropCopies, forgetPersonalData } from '../lib/offlineCopy'
import { clearApiCache } from '../lib/useApi'
import { todayIso } from './InjuryForm'

const today = todayIso()
const creatine = { id: 's1', name: 'Creatina', catalogKey: 'creatine_monohydrate', doseAmount: 40, doseUnit: 'G',
  timing: 'a colazione', notes: null, active: true, warning: 'Dose giornaliera oltre il massimo del catalogo.' }
const claim = (text: string) => ({ text, sourceUrl: 'https://example.org/fonte' })
const catalog = [{ key: 'omega_3', name: 'Omega-3', measures: 'EPA + DHA, non olio di pesce', usualDose: claim('250 mg.'),
  maxDaily: { amount: 5000, unit: 'MG', ...claim('Fino a 5 g.') }, evidence: [claim('Prova.')], cautions: [claim('Cautela.')] }]

function mockBackend() {
  const writes: { method: string; path: string; body?: string }[] = []
  const net = { down: false }
  const routes: Record<string, unknown> = {
    '/api/supplements': [creatine], '/api/supplements/catalog': catalog,
    [`/api/supplements/days/${today}`]: { date: today, supplements: [{ taken: false, supplement: creatine }] },
  }
  vi.stubGlobal('fetch', vi.fn((path: string, init?: RequestInit) => {
    if (init?.method) {
      writes.push({ method: init.method, path, body: init.body as string | undefined })
      return net.down ? Promise.reject(new TypeError('offline'))
        : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(creatine) })
    }
    return Promise.resolve({ ok: path in routes, status: path in routes ? 200 : 404, json: () => Promise.resolve(routes[path] ?? {}) })
  }))
  return { writes, net }
}

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

beforeEach(() => { localStorage.clear(); clearApiCache() })
afterEach(() => vi.unstubAllGlobals())

describe('Integratori', () => {
  it('marks one as taken with a tap, from Cibo, with the dose warning', async () => {
    const { writes } = mockBackend()
    open('/cibo')
    const button = await screen.findByRole('button', { name: /Creatina/ })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText(creatine.warning)).toBeInTheDocument()
    await userEvent.click(button)
    expect(writes).toEqual([{ method: 'PUT', path: `/api/supplements/days/${today}/s1`, body: '{}' }])
  })

  it('keeps what was typed without network and resends with the same id', async () => {
    const { writes, net } = mockBackend()
    net.down = true
    const first = open('/cibo/integratori')
    await screen.findByRole('option', { name: 'Omega-3' })
    const form = () => within(screen.getByRole('button', { name: 'Aggiungi' }).closest('form')!)
    await userEvent.selectOptions(form().getByLabelText('Dal catalogo'), 'omega_3')
    expect(form().getByLabelText('Nome')).toHaveValue('Omega-3')
    await userEvent.type(form().getByLabelText('Dose al giorno'), '1,5')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi' }))
    expect(await screen.findByText(/sia la quantità sia l'unità/)).toBeInTheDocument()
    await userEvent.selectOptions(form().getByLabelText('Unità'), 'G')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi' }))
    expect(await screen.findByText(/Il backend non risponde/)).toBeInTheDocument()

    first.unmount()
    net.down = false
    open('/cibo/integratori')
    expect(form().getByLabelText('Nome')).toHaveValue('Omega-3')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi' }))
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1]).toEqual(writes[0])
    expect(JSON.parse(writes[1].body!)).toEqual({ name: 'Omega-3', catalogKey: 'omega_3', doseAmount: 1.5, doseUnit: 'G', timing: null, notes: null, active: true })
    await waitFor(() => expect(localStorage.getItem('ghisa.draft.supplement')).toBeNull())
  })

  it('deactivates, edits and deletes, and links the sources', async () => {
    const { writes } = mockBackend()
    open('/cibo/integratori')
    await userEvent.click(await screen.findByRole('button', { name: 'Disattiva' }))
    await userEvent.click(screen.getByRole('button', { name: 'Modifica' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva le modifiche' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))
    await waitFor(() => expect(writes).toHaveLength(3))
    expect(writes.map((w) => [w.method, w.path])).toEqual([['PUT', '/api/supplements/s1'], ['PUT', '/api/supplements/s1'], ['DELETE', '/api/supplements/s1']])
    expect(JSON.parse(writes[0].body!)).toMatchObject({ active: false, doseAmount: 40 })
    expect(JSON.parse(writes[1].body!)).toMatchObject({ active: true, timing: 'a colazione' })
    expect(screen.getByRole('link', { name: 'Fonte: Cautela.' })).toHaveAttribute('href', 'https://example.org/fonte')
    expect(screen.getByText(/non consigli medici.*va a Claude/)).toBeInTheDocument()
  })

  it('forgets the drafts at an account change, also after an expired session, and at logout', () => {
    const put = () => localStorage.setItem('ghisa.draft.supplement', '{}')
    keepCopy('/api/me', { email: 'a@example.org' })
    put()
    dropCopies() // a 401
    keepCopy('/api/me', { email: 'a@example.org' })
    expect(localStorage.getItem('ghisa.draft.supplement')).not.toBeNull()
    dropCopies()
    keepCopy('/api/me', { email: 'b@example.org' })
    expect(localStorage.getItem('ghisa.draft.supplement')).toBeNull()
    put()
    forgetPersonalData()
    expect(localStorage.getItem('ghisa.draft.supplement')).toBeNull()
  })
})
