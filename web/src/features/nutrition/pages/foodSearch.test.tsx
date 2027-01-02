import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AddFood } from '../components/AddFood'
import table from '../data/foods.json'
import { searchFoods } from '../model/search'

const saved = [{ id: 'f1', name: 'Riso inventato', kcal: 360, protein: 7, carbs: 79, fat: 0.6 }]
const eaten = [{ name: 'Yogurt inventato', grams: 150, kcal: 150, protein: 15, carbs: 6, fat: 3 }]

function backend() {
  const writes: { path: string; body: unknown }[] = []
  const net = { down: false }
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      if (init?.method) {
        writes.push({ path, body: JSON.parse(String(init.body ?? 'null')) })
        if (net.down) return Promise.reject(new TypeError('offline'))
      }
      const answer = path.endsWith('/foods') ? saved : path.endsWith('/eaten') ? eaten : {}
      return Promise.resolve(new Response(JSON.stringify(answer)))
    }),
  )
  return { writes, net }
}

const form = () => {
  const view = render(
    <MemoryRouter>
      <AddFood date="2026-11-09" meal="LUNCH" />
    </MemoryRouter>,
  )
  const open = screen.queryByRole('button', { name: 'Cerca un alimento' })
  if (open) fireEvent.click(open)
  return view
}
const search = (text: string) => userEvent.type(screen.getByLabelText('Cerca un alimento'), text)
const names = (query: string) => searchFoods(query, saved, eaten).map((f) => f.name)

afterEach(() => vi.unstubAllGlobals())

describe('searching foods', () => {
  it('finds without accents, by the start of each word and with the other ending', () => {
    expect(names('caffe')).toContain('Caffè espresso')
    expect(names('tè')[0]).toBe('Tè')
    expect(names('pollo petto')).toContain('Petto di pollo, crudo')
    expect(names('uova')).toContain('Uovo sodo')
    expect(names('zzz')).toEqual([])
  })

  it.each([
    ['arancia', 'Arance'],
    ['olio di oliva', "Olio d'oliva"],
    ['olio extravergine', "Olio d'oliva"],
    ['uova', 'Uovo intero, crudo'],
    ['mela', 'Mele'],
    ['pera', 'Pere'],
    ['pesca', 'Pesche'],
    ['ciliegia', 'Ciliegie'],
    ['fico', 'Fichi'],
    ['cocomero', 'Anguria'],
    ['finocchio', 'Finocchio, crudo'],
    ['clementine', 'Clementine'],
    ['fette biscottate', 'Fette biscottate'],
    ['pizza', 'Pizza al formaggio, surgelata, cotta'],
  ])('«%s» puts %s first', (query, first) => {
    expect(names(query)[0]).toBe(first)
  })

  it('keeps the own foods before the table, six results at most', () => {
    const own = [{ ...saved[0], name: 'Torta di mele' }]
    expect(searchFoods('mele', own, [])[0]).toMatchObject({ name: 'Torta di mele', source: 'saved' })
    expect(searchFoods('c', [], [])).toHaveLength(6)
  })

  it('says how many foods it found, and brings the next field into view', async () => {
    const seen = vi.fn()
    Element.prototype.scrollIntoView = seen
    backend()
    form()
    await search('zzz')
    expect(screen.getByRole('status')).toHaveTextContent('Nessun alimento con questo nome.')
    await userEvent.clear(screen.getByLabelText('Cerca un alimento'))
    await search('banane')
    expect(screen.getByRole('status')).toHaveTextContent('1 alimento trovato.')
    await userEvent.click(screen.getByRole('button', { name: /^Banane/ }))
    expect(seen).toHaveBeenLastCalledWith({ block: 'center' })
    delete (Element.prototype as Partial<Element>).scrollIntoView
  })

  it('finds pasta by its shapes, and does not make up what the source has not', () => {
    expect(names('spaghetti')).toContain('Pasta di semola, cruda')
    expect(names('penne')).toContain('Pasta di semola, cotta')
    expect(names('gnocchi')).toEqual([])
    expect(names('prosciutto crudo')).toEqual([])
  })

  it('puts the saved and eaten foods first, and shows only those with nothing typed', () => {
    expect(names('')).toEqual(['Riso inventato', 'Yogurt inventato'])
    expect(names('riso')[0]).toBe('Riso inventato')
    expect(searchFoods('yogurt', [], eaten)[0]).toMatchObject({ source: 'eaten', kcal: 100, protein: 10 })
  })

  it('ships a table of distinct foods with plausible values', () => {
    expect(table.length).toBeGreaterThanOrEqual(150)
    expect(new Set(table.map((f) => f.id)).size).toBe(table.length)
    expect(new Set(table.map((f) => f.name)).size).toBe(table.length)
    for (const f of table) {
      expect(f.kcal).toBeLessThanOrEqual(902)
      expect(f.protein + f.carbs + f.fat).toBeLessThanOrEqual(101)
    }
  })

  it('logs a food of the table by search, grams and one confirm', async () => {
    const { writes } = backend()
    form()
    await search('petto di pollo crudo')
    await userEvent.click(screen.getByRole('button', { name: /^Petto di pollo, crudo Tabella/ }))
    expect(screen.getByLabelText('Grammi')).toHaveFocus()
    await userEvent.type(screen.getByLabelText('Grammi'), '200')
    expect(screen.getByText(/240 kcal/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0].body).toMatchObject({ name: 'Petto di pollo, crudo', grams: 200, kcal: 240, protein: 45 })
    expect(await screen.findByText('Salvato nel diario.')).toBeInTheDocument()
    expect(document.activeElement).not.toBe(document.body)
  })

  it('keeps the chosen food offline, after leaving, and resends the same line', async () => {
    const { writes, net } = backend()
    net.down = true
    const first = form()
    await search('banane')
    await userEvent.click(screen.getByRole('button', { name: /^Banane/ }))
    await userEvent.type(screen.getByLabelText('Grammi'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))
    await screen.findByRole('alert')
    first.unmount()
    net.down = false
    form()
    expect(screen.getByText('Banane')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }))

    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1].path).toBe(writes[0].path)
  })

  it('goes back to the search with «Cambia», and by hand starts from the words typed', async () => {
    backend()
    form()
    await search('banane')
    await userEvent.click(screen.getByRole('button', { name: /^Banane/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cambia' }))
    expect(screen.getByLabelText('Cerca un alimento')).toHaveFocus()
    await search('Torta della nonna')
    await userEvent.click(screen.getByRole('button', { name: 'Scrivi i valori a mano' }))
    expect(screen.getByLabelText('Nome')).toHaveValue('Torta della nonna')
    expect(screen.getByLabelText('Nome')).toHaveFocus()
  })

  it('is blank again after «Cambia» with no grams, also after reopening', async () => {
    backend()
    const first = form()
    await search('banane')
    await userEvent.click(screen.getByRole('button', { name: /^Banane/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cambia' }))
    const blank = () => {
      expect(screen.queryByText(/Non ancora nel diario/)).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Annulla' })).not.toBeInTheDocument()
    }
    blank()
    first.unmount()
    form()
    blank()
  })

  it('goes back to the search, focused, after deleting a saved food', async () => {
    backend()
    form()
    await userEvent.click(await screen.findByRole('button', { name: /^Riso inventato/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Elimina questo alimento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))
    await waitFor(() => expect(screen.getByLabelText('Cerca un alimento')).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Annulla' })).not.toBeInTheDocument()
  })

  it('reads a draft of the earlier version, by hand or with a saved food', async () => {
    backend()
    const blank = { grams: '50', kcal: '', protein: '', carbs: '', fat: '', keep: false }
    localStorage.setItem('ghisa.draft.food', JSON.stringify({ ...blank, foodId: '', name: 'Panino' }))
    const first = form()
    expect(screen.getByLabelText('Nome')).toHaveValue('Panino')
    first.unmount()
    localStorage.setItem('ghisa.draft.food', JSON.stringify({ ...blank, foodId: 'f1', name: '' }))
    form()
    expect(await screen.findByText('Riso inventato')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Elimina questo alimento' })).toBeInTheDocument()
  })
})
