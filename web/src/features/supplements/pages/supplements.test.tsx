import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../../app/App'
import { todayIso } from '../../../shared/format/format'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { dropCopies, forgetPersonalData, keepCopy } from '../../../shared/offline/offlineCopy'

const today = todayIso()
const creatine = {
  id: 's1',
  name: 'Creatina',
  catalogKey: 'creatine_monohydrate',
  doseAmount: 40,
  doseUnit: 'G',
  timing: 'a colazione',
  notes: null,
  active: true,
  warning: 'Dose giornaliera oltre il massimo del catalogo.',
}
const claim = (text: string) => ({ text, sourceUrl: 'https://example.org/fonte' })
const catalog = [
  {
    key: 'omega_3',
    name: 'Omega-3',
    measures: 'EPA + DHA, non olio di pesce',
    usualDose: claim('250 mg.'),
    maxDaily: { amount: 5000, unit: 'MG', ...claim('Fino a 5 g.') },
    evidence: [claim('Prova.')],
    cautions: [claim('Cautela.')],
  },
]

function mockBackend() {
  const writes: { method: string; path: string; body?: string }[] = []
  const net = { down: false }
  const routes: Record<string, unknown> = {
    '/api/supplements': [creatine],
    '/api/supplements/catalog': catalog,
    [`/api/supplements/days/${today}`]: { date: today, supplements: [{ taken: false, supplement: creatine }] },
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      if (init?.method) {
        writes.push({ method: init.method, path, body: init.body as string | undefined })
        return net.down
          ? Promise.reject(new TypeError('offline'))
          : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(creatine) })
      }
      return Promise.resolve({
        ok: path in routes,
        status: path in routes ? 200 : 404,
        json: () => Promise.resolve(routes[path] ?? {}),
      })
    }),
  )
  return { writes, net, routes }
}

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  clearApiCache()
})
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
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo integratore' }))
    await screen.findByRole('option', { name: 'Omega-3' })
    const form = () => within(screen.getByRole('button', { name: 'Aggiungi integratore' }).closest('form')!)
    await userEvent.selectOptions(form().getByLabelText('Dal catalogo'), 'omega_3')
    expect(form().getByLabelText('Nome')).toHaveValue('Omega-3')
    await userEvent.type(form().getByLabelText('Dose al giorno'), '1,5')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi integratore' }))
    expect(await screen.findByText(/sia la quantità sia l'unità/)).toBeInTheDocument()
    await userEvent.selectOptions(form().getByLabelText('Unità'), 'G')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi integratore' }))
    expect(await screen.findByText(/Ghisa non risponde/)).toBeInTheDocument()

    first.unmount()
    net.down = false
    open('/cibo/integratori')
    expect(form().getByLabelText('Nome')).toHaveValue('Omega-3')
    await userEvent.click(form().getByRole('button', { name: 'Aggiungi integratore' }))
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1]).toEqual(writes[0])
    expect(JSON.parse(writes[1].body!)).toEqual({
      name: 'Omega-3',
      catalogKey: 'omega_3',
      doseAmount: 1.5,
      doseUnit: 'G',
      timing: null,
      notes: null,
      active: true,
    })
    await waitFor(() => expect(localStorage.getItem('ghisa.draft.supplement')).toBeNull())
  })

  it('deactivates, edits and deletes, and links the sources', async () => {
    const { writes } = mockBackend()
    open('/cibo/integratori')
    expect(await screen.findByRole('button', { name: 'Nuovo integratore' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Mostra dosi e fonti' })).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni Creatina' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Disattiva' }))
    await userEvent.click(screen.getByRole('button', { name: 'Modifica' }))
    await userEvent.click(screen.getByRole('button', { name: /^Salva (l'infortunio|integratore)$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Elimina integratore' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))
    await waitFor(() => expect(writes).toHaveLength(3))
    expect(writes.map((w) => [w.method, w.path])).toEqual([
      ['PUT', '/api/supplements/s1'],
      ['PUT', '/api/supplements/s1'],
      ['DELETE', '/api/supplements/s1'],
    ])
    expect(JSON.parse(writes[0].body!)).toMatchObject({ active: false, doseAmount: 40 })
    expect(JSON.parse(writes[1].body!)).toMatchObject({ active: true, timing: 'a colazione' })
    await userEvent.click(screen.getByRole('button', { name: 'Mostra dosi e fonti' }))
    expect(screen.getByRole('link', { name: 'Fonte: Cautela.' })).toHaveAttribute('href', 'https://example.org/fonte')
    expect(screen.getByText(/non consigli medici.*servizio esterno/)).toBeInTheDocument()
  })

  it('keeps the supplement actions toggle mounted while it opens and closes', async () => {
    mockBackend()
    open('/cibo/integratori')
    const toggle = await screen.findByRole('button', { name: 'Altre azioni Creatina' })
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Chiudi le azioni' })).toBe(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Altre azioni Creatina' })).toBe(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the supplement form and catalog buttons mounted when opened', async () => {
    mockBackend()
    open('/cibo/integratori')
    const formToggle = await screen.findByRole('button', { name: 'Nuovo integratore' })
    await userEvent.click(formToggle)
    expect(screen.getByRole('button', { name: 'Nuovo integratore' })).toBe(formToggle)
    expect(formToggle).toHaveAttribute('aria-expanded', 'true')
    const catalogToggle = screen.getByRole('button', { name: 'Mostra dosi e fonti' })
    await userEvent.click(catalogToggle)
    expect(screen.getByRole('button', { name: 'Mostra dosi e fonti' })).toBe(catalogToggle)
    expect(catalogToggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('does not overwrite newer data with an abandoned draft, without telling', async () => {
    const { writes } = mockBackend()
    localStorage.setItem(
      'ghisa.draft.supplement.s1',
      JSON.stringify({ catalogKey: '', name: 'Vecchia', amount: '3', unit: 'G', timing: '', notes: '', base: 'old' }),
    )
    open('/cibo/integratori')
    // A change left half written opens by itself.
    expect(await screen.findByText(/cambiato dopo l'inizio/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Salva (l'infortunio|integratore)$/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Usa i dati nuovi' }))
    expect(screen.getAllByLabelText('Nome')[0]).toHaveValue('Creatina')
    expect(writes).toHaveLength(0)
  })

  it('checks the server again before saving an edit', async () => {
    const { writes, routes } = mockBackend()
    open('/cibo/integratori')
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni Creatina' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }))
    await userEvent.type(screen.getAllByLabelText('Note')[0], 'mia')
    routes['/api/supplements'] = [{ ...creatine, doseAmount: 5 }]
    await userEvent.click(screen.getByRole('button', { name: /^Salva (l'infortunio|integratore)$/ }))
    expect(await screen.findByText(/cambiato dopo l'inizio/)).toBeInTheDocument()
    expect(writes).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Tieni la mia bozza' }))
    await userEvent.click(screen.getByRole('button', { name: /^Salva (l'infortunio|integratore)$/ }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(JSON.parse(writes[0].body!)).toMatchObject({ notes: 'mia', doseAmount: 40 })
  })

  it('locks the fields while saving', async () => {
    mockBackend()
    open('/cibo/integratori')
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo integratore' }))
    await screen.findByRole('option', { name: 'Omega-3' })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    const form = within(screen.getByRole('button', { name: 'Aggiungi integratore' }).closest('form')!)
    await userEvent.type(form.getByLabelText('Nome'), 'Zinco')
    await userEvent.click(form.getByRole('button', { name: 'Aggiungi integratore' }))
    expect(form.getByLabelText('Nome')).toBeDisabled()
    expect(form.getByLabelText('Note')).toBeDisabled()
  })

  it('keeps the daily tick off until the state has arrived', async () => {
    mockBackend()
    const first = open('/cibo')
    await waitFor(() => expect(screen.getByRole('button', { name: /Creatina/ })).toBeEnabled())
    first.unmount()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    open('/cibo')
    expect(await screen.findByRole('button', { name: /Creatina/ })).toBeDisabled()
  })

  it('says when a dose cannot be checked against the maximum', async () => {
    const { routes } = mockBackend()
    const omega = { ...creatine, name: 'Olio', catalogKey: 'omega_3', doseAmount: 2, doseUnit: 'UNIT', warning: null }
    routes['/api/supplements'] = [omega]
    routes[`/api/supplements/days/${today}`] = { date: today, supplements: [{ taken: false, supplement: omega }] }
    const first = open('/cibo/integratori')
    expect(await screen.findByText(/Dose non controllata/)).toBeInTheDocument()
    first.unmount()
    open('/cibo')
    expect(await screen.findByText(/Dose non controllata/)).toBeInTheDocument()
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
