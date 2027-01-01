import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { dismissAll, followChange } from '../../shared/model/linked'
import type { LinkedChange, LinkedResult } from '../../shared/types/types'
import { LinkedSheet } from './LinkedSheet'

let admin = true
vi.mock('../../shared/api/AuthGate', () => ({ useIsAdmin: () => admin }))

const item = (id: string, over: Partial<LinkedChange> = {}): LinkedChange => ({
  id,
  action: 'APPLY',
  title: `Voce ${id}`,
  from: '3 allenamenti',
  to: '4 allenamenti',
  why: 'Perché sì.',
  page: null,
  request: null,
  ...over,
})
const coach = item('profile', { action: 'COACH', from: null, to: null, page: 'PROGRAM', request: 'Adegua le schede' })

function backend(...answers: (LinkedResult | number)[]) {
  const calls: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) })
      const answer = answers.shift() ?? { items: [], followUp: null }
      return Promise.resolve(
        typeof answer === 'number'
          ? new Response(JSON.stringify({ message: 'La proposta non vale più' }), { status: answer })
          : new Response(JSON.stringify(answer), { status: 200 }),
      )
    }),
  )
  return calls
}

function Where() {
  const { pathname, state } = useLocation()
  return <p data-testid="where">{`${pathname} ${(state as { request?: string } | null)?.request ?? ''}`}</p>
}

async function open() {
  render(
    <MemoryRouter>
      <LinkedSheet />
      <Where />
    </MemoryRouter>,
  )
  await act(async () => followChange({ kind: 'PROFILE' }))
}

afterEach(() => {
  act(() => dismissAll())
  admin = true
  vi.unstubAllGlobals()
})

test('says what, from what to what and why; one by one, and nothing is written for «Lascia così»', async () => {
  const calls = backend({ items: [item('plan-days'), item('activity')], followUp: null })
  await open()
  expect(screen.getByRole('dialog', { name: 'Cambia anche questo' })).toBeInTheDocument()
  expect(screen.getAllByText('da 3 allenamenti')).toHaveLength(2)

  await userEvent.click(screen.getAllByRole('button', { name: 'Lascia così' })[0])

  expect(screen.queryByText('Voce plan-days')).not.toBeInTheDocument()
  expect(calls).toHaveLength(1)
})

test('«Aggiorna» sends the value shown and follows up; a refusal stays on screen', async () => {
  const follow = { kind: 'SCHEDULE' } as LinkedResult['followUp']
  const calls = backend(
    { items: [item('gone:1'), item('activity')], followUp: null },
    409,
    { items: [item('gone:1'), item('activity')], followUp: follow },
    { items: [item('plan-days')], followUp: null },
  )
  await open()
  const update = () => screen.getAllByRole('button', { name: 'Aggiorna' })[0]
  await userEvent.click(update())
  expect(await screen.findByRole('alert')).toHaveTextContent('non vale più')

  await userEvent.click(update())

  expect(await screen.findByText('Voce plan-days')).toBeInTheDocument()
  expect(screen.queryByText('Voce gone:1')).not.toBeInTheDocument()
  expect(calls[2].url).toContain('/api/linked-changes/apply?zone=')
  expect(calls[2].body).toMatchObject({
    id: 'gone:1',
    from: '3 allenamenti',
    to: '4 allenamenti',
    change: { kind: 'PROFILE' },
  })
})

test('the coach button only opens the page with the request written: Claude is not called', async () => {
  const calls = backend({ items: [coach], followUp: null })
  await open()

  await userEvent.click(screen.getByRole('button', { name: /Chiedi al coach di adeguare/ }))

  expect(screen.getByTestId('where')).toHaveTextContent('/schede/programma Adegua le schede')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(calls).toHaveLength(1)
})

test('without the admin role there is the notice and no coach', async () => {
  admin = false
  backend({ items: [coach], followUp: null })
  await open()

  expect(screen.queryByRole('button', { name: /coach/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ho capito' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('what already followed by itself is only said; nothing to say opens nothing', async () => {
  backend({ items: [item('targets', { action: 'INFO' })], followUp: null }, { items: [], followUp: null })
  await open()
  expect(screen.getByRole('dialog', { name: 'Si è aggiornato da solo' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Aggiorna' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
  await act(async () => followChange({ kind: 'PROFILE' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('closing while «Aggiorna» is on its way brings nothing back', async () => {
  backend()
  await open()
  let answer: (r: Response) => void = () => {}
  const replies = [
    Promise.resolve(new Response(JSON.stringify({ items: [item('plan-days'), item('activity')], followUp: null }))),
    new Promise<Response>((resolve) => (answer = resolve)),
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(() => replies.shift()),
  )
  await act(async () => followChange({ kind: 'PROFILE' }))
  await userEvent.click(screen.getAllByRole('button', { name: 'Aggiorna' })[0])

  // What Esc and «back» do to a modal dialog.
  act(() => void screen.getByRole('dialog').dispatchEvent(new Event('close')))
  await act(async () => answer(new Response(JSON.stringify({ items: [item('activity')], followUp: null }))))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('inside the guided setup nothing is asked and nothing opens', async () => {
  const calls = backend({ items: [item('plan-days')], followUp: null })
  window.history.pushState({}, '', '/guida/profilo')
  await open()

  expect(calls).toHaveLength(0)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  window.history.pushState({}, '', '/')
})

test('after «Aggiorna» what waits from an earlier save is worked out again', async () => {
  const calls = backend(
    { items: [item('activity')], followUp: null },
    { items: [item('plan-days')], followUp: null },
    { items: [], followUp: null },
    { items: [item('activity', { to: '5 allenamenti' })], followUp: null },
  )
  await open()
  await act(async () => followChange({ kind: 'SCHEDULE' }))

  await userEvent.click(screen.getAllByRole('button', { name: 'Aggiorna' })[1])

  expect(await screen.findByText('a 5 allenamenti')).toBeInTheDocument()
  expect(screen.queryByText('Voce plan-days')).not.toBeInTheDocument()
  expect(calls[3].body).toMatchObject({ kind: 'PROFILE' })
})
