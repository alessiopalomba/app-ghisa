import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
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
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Page />} />
          <Route path="/infortuni" element={<PageNav />} />
        </Routes>
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'avanti' }))
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(screen.getByRole('button', { name: 'avanti' })).toBeInTheDocument()
  })

  it('goes to the section when the page was opened directly', async () => {
    render(
      <MemoryRouter initialEntries={['/infortuni']}>
        <Routes>
          <Route path="/infortuni" element={<PageNav />} />
          <Route path="/profilo" element={<p>il profilo</p>} />
        </Routes>
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(screen.getByText('il profilo')).toBeInTheDocument()
  })
})
