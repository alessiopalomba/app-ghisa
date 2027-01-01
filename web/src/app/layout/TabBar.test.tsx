import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TabBar } from './TabBar'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  )

describe('TabBar', () => {
  it('shows the five sections and no «Altro»', () => {
    renderAt('/')
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Oggi',
      'Allenamento',
      'Cibo',
      'Progressi',
      'Profilo',
    ])
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    ['/piano', 'Allenamento'],
    ['/muscoli', 'Progressi'],
    ['/infortuni', 'Profilo'],
  ])('lights up %s under %s', (path, label) => {
    renderAt(path)
    expect(screen.getByRole('link', { name: label })).toHaveClass('active')
  })
})
