import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CoachWaiting, useCoach } from './CoachWaiting'

function Harness({ request }: { request: () => Promise<unknown> }) {
  const coach = useCoach()
  return (
    <>
      <button type="button" disabled={coach.busy} onClick={() => coach.ask(request)}>
        Chiedi
      </button>
      <CoachWaiting coach={coach} doing="Claude sta preparando la risposta…" />
    </>
  )
}

afterEach(() => vi.useRealTimers())

describe('waiting for the coach', () => {
  it('says what it does and for how long, without announcing the time', async () => {
    vi.useFakeTimers()
    render(<Harness request={() => new Promise(() => {})} />)

    fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }))
    expect(screen.getByRole('button', { name: 'Chiedi' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Claude sta preparando la risposta…')
    await act(() => vi.advanceTimersByTimeAsync(65_000))

    expect(screen.getByText(/Trascorsi 1:05/)).toBeInTheDocument()
    expect(screen.getByRole('status')).not.toHaveTextContent('1:05')
  })

  it('on failure says why, and «Riprova» sends the same request again', async () => {
    const request = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new Error('Claude non risponde.'))
      .mockResolvedValue(undefined)
    render(<Harness request={request} />)

    fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Claude non risponde.')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    })

    expect(request).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
