import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveOutbox } from '../../../shared/offline/workoutStore'
import { WorkoutDebrief } from './WorkoutDebrief'

const advice = {
  answer: 'Meglio della scorsa volta.',
  food: 'Riso e pollo.',
  supplements: [{ name: 'Creatina', advice: 'Col pasto.' }],
  costUsd: 0,
}
const ok = { ok: true, status: 200, json: () => Promise.resolve(advice) } as Response
const ask = () => userEvent.click(screen.getByRole('button', { name: "Chiedi al coach com'è andata" }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  saveOutbox([])
})

describe('WorkoutDebrief', () => {
  it('shows the answer with the medical line, and keeps the focus', async () => {
    const fetch = vi.fn(() => Promise.resolve(ok))
    vi.stubGlobal('fetch', fetch)
    render(<WorkoutDebrief workoutId="w1" />)
    await ask()
    expect(await screen.findByText(/Riso e pollo/)).toBeTruthy()
    expect(screen.getByText('Meglio della scorsa volta.')).toBeTruthy()
    expect(screen.getByText(/non sono un medico/)).toBeTruthy()
    expect(document.activeElement).not.toBe(document.body)
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/coach/debrief/w1'), expect.anything())
  })

  it('says it needs the network, without asking', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(<WorkoutDebrief workoutId="w1" />)
    await ask()
    expect(await screen.findByText(/Serve la rete/)).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('says so when the request does not get through', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    render(<WorkoutDebrief workoutId="w1" />)
    await ask()
    expect(await screen.findByText(/controlla la connessione/)).toBeTruthy()
  })

  it('says a workout is not sent yet instead of asking', () => {
    saveOutbox([{ id: 'w1', owner: null, body: {} } as never])
    render(<WorkoutDebrief workoutId="w1" />)
    expect(screen.getByText(/non ancora inviato/)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('drops the answer for a workout already left', async () => {
    let answer: (r: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    )
    const view = render(<WorkoutDebrief key="w1" workoutId="w1" />)
    await ask()
    view.rerender(<WorkoutDebrief key="w2" workoutId="w2" />)
    await act(async () => answer(ok))
    expect(screen.queryByText(/Riso e pollo/)).toBeNull()
  })
})
