import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { MeasurementsPage } from './MeasurementsPage'

afterEach(() => {
  clearApiCache()
  vi.unstubAllGlobals()
})

/** An invented backend; `status`: what a write answers. */
function backend(status: number) {
  const list: unknown[] = []
  const posted: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return Promise.resolve(new Response(JSON.stringify(list)))
      posted.push(JSON.parse(init.body as string))
      if (status === 204) list.push({ date: '2026-11-02', values: { weight_kg: 72.5 } })
      return Promise.resolve(new Response(null, { status }))
    }),
  )
  return posted
}

const field = () => screen.getByLabelText('Peso di oggi (kg)')
const save = () => screen.getByRole('button', { name: 'Salva il peso' })

it('adds the weight, with a comma too, and shows it', async () => {
  const posted = backend(204)
  const user = userEvent.setup()
  render(<MeasurementsPage />, { wrapper: MemoryRouter })
  expect(await screen.findByText('Nessuna misura registrata.')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('Hevy')

  await user.type(field(), '72,5')
  await user.click(save())

  expect(await screen.findByText('Tutte le misure')).toBeInTheDocument()
  expect(screen.getByText('Salvato.')).toBeInTheDocument()
  expect(posted).toEqual([{ weightKg: 72.5 }])
  expect(field()).toHaveValue('')
  expect(save()).toHaveFocus()
})

it('says what is wrong and keeps what was typed', async () => {
  const posted = backend(500)
  const user = userEvent.setup()
  render(<MeasurementsPage />, { wrapper: MemoryRouter })

  await user.type(field(), '500')
  await user.click(save())
  expect(screen.getByRole('alert')).toHaveTextContent('da 30 a 300')
  expect(posted).toEqual([])

  await user.clear(field())
  await user.type(field(), '80')
  await user.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato.')
  expect(field()).toHaveValue('80')
})
