import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Trash2 } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmAction } from './ConfirmAction'

afterEach(() => vi.unstubAllGlobals())

function setup(status = 204, onDone = vi.fn()) {
  const fetchMock = vi.fn(() =>
    Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve({ message: 'No' }) } as Response),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <ConfirmAction
      method="DELETE"
      path="/api/injuries/1"
      icon={Trash2}
      label="Cancella"
      question="Cancello l'infortunio."
      confirm="Sì, elimina"
      onDone={onDone}
    />,
  )
  return { fetchMock, onDone }
}

describe('confirm action', () => {
  it('ignores the second tap of a double tap, not a later answer', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const { fetchMock } = setup()
    const finger = { clientX: 90, clientY: 500 }

    fireEvent.click(screen.getByRole('button', { name: 'Cancella' }), finger)
    clock.mockReturnValue(1200)
    fireEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }), finger)
    expect(fetchMock).not.toHaveBeenCalled()

    clock.mockReturnValue(1600)
    fireEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }), finger)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    clock.mockRestore()
  })

  it('moves the focus to the question, and back to the button on «Annulla»', async () => {
    const { fetchMock } = setup()
    screen.getByRole('button', { name: 'Cancella' }).focus()

    await userEvent.keyboard('{Enter}')
    expect(screen.getByText("Cancello l'infortunio.")).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByRole('button', { name: 'Cancella' })).toHaveFocus()
  })

  it('does nothing until the second tap, and says what it will do', async () => {
    const { fetchMock } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Cancella' }))

    expect(screen.getByText("Cancello l'infortunio.")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.getByRole('button', { name: 'Cancella' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('scrolls an opened confirmation into view when requested', async () => {
    const scroll = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll })
    render(
      <ConfirmAction
        action={vi.fn()}
        icon={Trash2}
        label="Scarta allenamento"
        question="Butto via questo allenamento."
        confirm="Sì, scartalo"
        revealConfirm
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Scarta allenamento' }))
    expect(scroll).toHaveBeenCalledWith({ block: 'center' })
  })

  it('sends the request on the second tap and tells the page it is done', async () => {
    const { fetchMock, onDone } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Cancella' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith('/api/injuries/1', expect.objectContaining({ method: 'DELETE' }))
  })

  it('shows why it failed and does not tell the page it is done', async () => {
    const { onDone } = setup(404)

    await userEvent.click(screen.getByRole('button', { name: 'Cancella' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, elimina' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No')
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Cancella' })).toBeInTheDocument()
  })
})
