import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../hooks/useApi'
import { ImportCard } from './ImportCard'

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
})

describe('the compact Hevy notice', () => {
  it('links to Schede when the plan uses routines still on Hevy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ referenced: ['r-1'] })))),
    )
    render(
      <MemoryRouter>
        <ImportCard compact />
      </MemoryRouter>,
    )

    const link = await screen.findByRole('link', { name: 'Apri Schede' })
    expect(link).toHaveAttribute('href', '/schede')
    expect(screen.getByText(/Schede su Hevy/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Porta le schede in Ghisa' })).not.toBeInTheDocument()
  })
})
