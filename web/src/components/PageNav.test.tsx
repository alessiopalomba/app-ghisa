import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { PageNav } from './PageNav'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PageNav />
    </MemoryRouter>,
  )

function Page() {
  const navigate = useNavigate()
  return (
    <>
      <PageNav />
      <button type="button" onClick={() => navigate('/infortuni')}>
        avanti
      </button>
    </>
  )
}

describe('PageNav', () => {
  it('offers the views of the section and marks the one on screen', () => {
    renderAt('/piano/settimana')
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Schede', 'Settimana', 'Piano a fasi'])
    expect(screen.getByRole('link', { name: 'Settimana' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Piano a fasi' })).not.toHaveAttribute('aria-current')
  })

  it('goes back to the page one came from', async () => {
    window.history.replaceState(null, '', '/')
    render(
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Page />} />
          <Route path="/infortuni" element={<PageNav />} />
        </Routes>
      </BrowserRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'avanti' }))
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(await screen.findByRole('button', { name: 'avanti' })).toBeInTheDocument()
  })

  it.each([
    ['/infortuni', '/profilo'],
    ['/allenamenti/a1', '/allenamenti'],
    ['/esercizi/e1', '/esercizi'],
    ['/schede/mie/1', '/schede'],
  ])('from %s opened directly goes to %s, never out of the app', async (from, to) => {
    window.history.replaceState(null, '', from)
    const entries = window.history.length
    render(
      <BrowserRouter>
        <Routes>
          <Route path={from} element={<PageNav />} />
          <Route path={to} element={<p>arrivato</p>} />
        </Routes>
      </BrowserRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(screen.getByText('arrivato')).toBeInTheDocument()
    expect(window.history.length).toBe(entries)
  })
})
