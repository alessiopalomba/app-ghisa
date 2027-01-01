import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { dayKey } from '../../../shared/model/calendar'
import type { Session } from '../../../shared/types/types'
import { MoveSessions } from './MoveSessions'

const today = dayKey(new Date())
const later = new Date()
later.setDate(later.getDate() + 3)
const tomorrowish = dayKey(later)
const session: Session = {
  id: 's-1',
  weekday: null,
  time: '18:00:00',
  kind: 'ROUTINE',
  routineId: 'r-1',
  runKind: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
})

it('moves one session, says why it could not, and puts a moved one back', async () => {
  const calls: { url: string; body: unknown }[] = []
  let refuse = true
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      let status = 200
      if (init?.method === 'PUT') {
        calls.push({ url, body: JSON.parse(String(init.body)) })
        if (refuse) status = 400
        refuse = false
      }
      const item = {
        date: today,
        session,
        title: 'Spinta',
        status: 'PENDING',
        recovery: false,
        movedFrom: tomorrowish,
      }
      return Promise.resolve({
        ok: status < 400,
        status,
        json: () => Promise.resolve(status === 200 ? { today, items: [item] } : { detail: 'Quel giorno c’è già' }),
      } as Response)
    }),
  )
  const user = userEvent.setup()
  render(<MoveSessions program={[session]} />)

  await user.click(await screen.findByRole('button', { name: 'Sposta: Spinta, oggi' }))
  expect(screen.getByLabelText('Nuovo giorno')).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Annulla' }))
  expect(screen.getByRole('button', { name: 'Sposta: Spinta, oggi' })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Sposta: Spinta, oggi' }))
  await user.click(screen.getByRole('button', { name: 'Sposta qui' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Non spostata.')
  expect(screen.getByLabelText('Nuovo orario')).toHaveValue('18:00')
  fireEvent.change(screen.getByLabelText('Nuovo giorno'), { target: { value: tomorrowish } })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Rimetti al suo posto' }))

  await waitFor(() => expect(screen.queryByLabelText('Nuovo orario')).not.toBeInTheDocument())
  expect(screen.getByRole('status')).toHaveTextContent(/^Spostata a .* alle 18:00/)
  expect(screen.getByRole('status')).toHaveFocus()
  expect(calls[1].url).toContain(`/api/week/days/${tomorrowish}/s-1/move`)
  expect(calls[1].body).toEqual({ on: tomorrowish, time: '18:00' })
})

it('warns of two routines on a day and offers no way back to a day gone by', async () => {
  const item = { date: today, session, title: 'Spinta', status: 'PENDING', recovery: false }
  const other = { ...item, session: { ...session, id: 's-2' }, title: 'Tirata', date: tomorrowish }
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ today, items: [{ ...item, movedFrom: '2026-01-01' }, other] }),
      } as Response),
    ),
  )
  const user = userEvent.setup()
  render(<MoveSessions program={[session]} />)

  await user.click(await screen.findByRole('button', { name: 'Sposta: Spinta, oggi' }))
  expect(screen.queryByRole('button', { name: 'Rimetti al suo posto' })).not.toBeInTheDocument()
  expect(screen.queryByText(/ne avresti due/)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Nuovo giorno'), { target: { value: tomorrowish } })
  expect(screen.getByText(/ne avresti due/)).toBeInTheDocument()
})
