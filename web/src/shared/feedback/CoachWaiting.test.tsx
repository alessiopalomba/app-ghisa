import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CoachWaiting, SETTLE_MS, useCoach } from './CoachWaiting'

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

  it('brings the failure into view only once a second tap cannot follow', async () => {
    vi.useFakeTimers()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    render(<Harness request={() => Promise.reject(new Error('No.'))} />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }))
    })
    await act(() => vi.advanceTimersByTimeAsync(SETTLE_MS - 1))
    expect(scroll).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(1))

    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })

  it('after «Riprova» keeps the focus on the box, waiting and failed again', async () => {
    let fail: (e: Error) => void = () => {}
    render(
      <Harness
        request={() =>
          new Promise((_, reject) => {
            fail = reject
          })
        }
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Chiedi' }))
    await act(async () => fail(new Error('No.')))

    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(screen.getByRole('status').closest('.coach-box')).toHaveFocus()
    await act(async () => fail(new Error('No.')))

    expect(screen.getByRole('alert').closest('.coach-box')).toHaveFocus()
  })
})
