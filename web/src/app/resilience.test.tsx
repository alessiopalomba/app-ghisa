import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './layout/ErrorBoundary'
import { OfflineBanner } from './layout/OfflineBanner'
import { NotFoundPage } from './routes/NotFoundPage'

afterEach(() => vi.restoreAllMocks())

function Boom({ explode }: { explode: boolean }) {
  if (explode) throw new Error('boom')
  return <p>tutto ok</p>
}

describe('ErrorBoundary', () => {
  it('shows a notice instead of a white screen and lets the user try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let explode = true
    // biome-ignore lint/correctness/noComponentHookFactories: a throw-away page of this test
    const Page = () => <Boom explode={explode} />
    const user = userEvent.setup()
    render(
      <ErrorBoundary>
        <Page />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Qualcosa è andato storto')
    explode = false
    await user.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(screen.getByText('tutto ok')).toBeInTheDocument()
  })

  it('renders its children when nothing fails', () => {
    render(
      <ErrorBoundary>
        <Boom explode={false} />
      </ErrorBoundary>,
    )
    expect(screen.getByText('tutto ok')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('NotFoundPage', () => {
  it('says the page does not exist and links back to Oggi', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Pagina non trovata' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Vai a Oggi' })).toHaveAttribute('href', '/')
  })
})

describe('OfflineBanner', () => {
  it('appears when the connection drops and goes away when it is back', () => {
    render(<OfflineBanner />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByRole('status')).toHaveTextContent('Sei offline')

    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('stays while still offline when asked to retry', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const user = userEvent.setup()
    render(<OfflineBanner />)

    expect(screen.getByRole('status')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(screen.getByRole('status')).toBeInTheDocument()

    online.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
