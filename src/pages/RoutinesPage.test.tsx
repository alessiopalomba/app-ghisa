import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RoutinesPage } from './RoutinesPage'

const routine = (id: string, title: string, folderId: number | null) => ({ id, title, folderId, exercises: [] })
const routines = [routine('r-1', 'Gambe A', 7), routine('r-2', 'Spinta', 7), routine('r-3', 'Vecchia', 42), routine('r-4', 'Libera', null)]
const folders = [{ id: 7, title: 'Rientro', index: 0 }, { id: 42, title: 'Archivio', index: 1 }]
const archived = [{ id: 'a-1', routineId: 'r-3', title: 'Vecchia', folderTitle: 'Vecchio', archivedAt: '2026-12-24T10:00:00Z', movedOnHevy: true, exercises: [] }]

function backend() {
  const calls: { method: string; url: string }[] = []
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    calls.push({ method: init?.method ?? 'GET', url })
    const answer = url === '/api/routines' ? routines : url === '/api/routine-folders' ? folders : url === '/api/routine-archive' ? archived
      : { folderId: 42, routines: [{ routineId: 'r-1', title: 'Gambe A', movedOnHevy: true, message: null }, { routineId: 'r-2', title: 'Spinta', movedOnHevy: true, message: null }] }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) } as Response)
  }))
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('routines page', () => {
  it('hides the routines Hevy has moved to Archivio, and offers to archive a real folder only', async () => {
    backend()
    render(<MemoryRouter><RoutinesPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Vecchia' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Archivia la cartella' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Archivio' })).toHaveAttribute('href', '/schede/archivio')
  })

  it('archives the whole folder after the user confirms', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(<MemoryRouter><RoutinesPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Archivia la cartella' }))
    expect(screen.getByText(/Salvo la copia di 2 schede/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/archive'))).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    expect(await screen.findByText('✓ Gambe A: copia salvata e spostata su Hevy')).toBeInTheDocument()
    expect(calls.filter((c) => c.url === '/api/routine-folders/7/archive' && c.method === 'POST')).toHaveLength(1)
  })
})
