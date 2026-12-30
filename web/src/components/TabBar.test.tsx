import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { TabBar } from './TabBar'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  )

describe('TabBar', () => {
  it('shows four tabs and Altro, with the current one marked', () => {
    renderAt('/piano')
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Oggi', 'Piano', 'Schede', 'Claude'])
    expect(screen.getByRole('link', { name: 'Piano' })).toHaveClass('active')
    expect(screen.getByRole('button', { name: 'Altro' })).not.toHaveClass('active')
  })

  it('marks Altro for a section behind it', () => {
    renderAt('/esercizi')
    expect(screen.getByRole('button', { name: 'Altro' })).toHaveClass('active')
  })

  it('opens a sheet with the other sections and closes it on Escape', async () => {
    renderAt('/')
    await userEvent.click(screen.getByRole('button', { name: 'Altro' }))
    const sheet = screen.getByRole('dialog', { name: 'Altre sezioni' })
    expect(sheet).toHaveTextContent('Progressi')
    expect(sheet).not.toHaveTextContent('Muscoli')
    expect(sheet).toHaveTextContent('Infortuni')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes the sheet after choosing a section', async () => {
    renderAt('/')
    await userEvent.click(screen.getByRole('button', { name: 'Altro' }))
    await userEvent.click(screen.getByRole('link', { name: 'Esercizi' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('marks Altro on a sub-view of Progressi, and lights Progressi in the sheet', async () => {
    renderAt('/muscoli')
    expect(screen.getByRole('button', { name: 'Altro' })).toHaveClass('active')
    await userEvent.click(screen.getByRole('button', { name: 'Altro' }))
    expect(screen.getByRole('link', { name: 'Progressi' })).toHaveClass('active')
  })
})
