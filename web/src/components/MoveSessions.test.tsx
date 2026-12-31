import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { dayKey } from '../lib/calendar'
import type { Session } from '../lib/types'
import { clearApiCache } from '../lib/useApi'
import { MoveSessions } from './MoveSessions'

const today = dayKey(new Date())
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
        movedFrom: '2026-01-01',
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
  await user.click(screen.getByRole('button', { name: 'Sposta qui' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Non spostata.')
  expect(screen.getByLabelText('Nuovo orario')).toHaveValue('18:00')

  await user.click(screen.getByRole('button', { name: 'Rimetti al suo posto' }))

  await waitFor(() => expect(screen.queryByLabelText('Nuovo orario')).not.toBeInTheDocument())
  expect(calls[1].url).toContain('/api/week/days/2026-01-01/s-1/move')
  expect(calls[1].body).toEqual({ on: '2026-01-01', time: '18:00' })
})
