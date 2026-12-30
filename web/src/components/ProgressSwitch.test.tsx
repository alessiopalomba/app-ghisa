import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ProgressSwitch } from './ProgressSwitch'

describe('progress switch', () => {
  it('links the three views and marks the one being looked at', () => {
    render(
      <MemoryRouter initialEntries={['/allenamenti']}>
        <ProgressSwitch />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Panoramica' })).toHaveAttribute('href', '/panoramica')
    expect(screen.getByRole('link', { name: 'Allenamenti' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Muscoli' })).not.toHaveAttribute('aria-current')
  })
})
