import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadChat, saveChat } from '../model/chatMemory'
import { ChatPage } from './ChatPage'

beforeEach(() => sessionStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('chat memory', () => {
  it('keeps the last 20 messages, drops malformed ones, and forgets on an empty save', () => {
    saveChat(Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }) as const))
    expect(loadChat()).toHaveLength(20)
    expect(loadChat()[0].content).toBe('m5')

    sessionStorage.setItem(
      'ghisa.chat',
      JSON.stringify([{ role: 'user', content: 'ok' }, { role: 'x', content: 'no' }, { content: 3 }, null]),
    )
    expect(loadChat()).toEqual([{ role: 'user', content: 'ok' }])
    sessionStorage.setItem('ghisa.chat', 'not json')
    expect(loadChat()).toEqual([])

    saveChat([])
    expect(sessionStorage.getItem('ghisa.chat')).toBeNull()
  })
})

describe('chat page', () => {
  it('restores the conversation after leaving the page, and starts a new one on request', async () => {
    saveChat([
      { role: 'user', content: 'Come sto andando?' },
      { role: 'assistant', content: 'Bene, continua così.' },
    ])
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Come sto andando?')).toBeInTheDocument()
    expect(screen.getByText('Bene, continua così.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Nuova conversazione' }))

    expect(screen.queryByText('Bene, continua così.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Come sto andando e cosa dovrei migliorare\?/ })).toBeInTheDocument()
    expect(loadChat()).toEqual([])
  })

  it('keeps the answer even if the user leaves the page before it arrives', async () => {
    let answer: (r: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            answer = resolve
          }),
      ),
    )
    const user = userEvent.setup()
    const { unmount } = render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Il tuo messaggio'), 'Ciao')
    await user.click(screen.getByRole('button', { name: 'Invia' }))
    unmount()
    answer({ ok: true, status: 200, json: () => Promise.resolve({ reply: 'Ciao a te' }) } as Response)
    await new Promise((r) => setTimeout(r, 20))

    expect(loadChat()).toEqual([
      { role: 'user', content: 'Ciao' },
      { role: 'assistant', content: 'Ciao a te' },
    ])
  })
})

describe('the note Claude proposes', () => {
  it('is saved only when the user says so', async () => {
    const fetch = vi.fn((path: string, _init?: RequestInit) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            path === '/api/chat' ? { reply: 'Vai piano.', costUsd: 0, proposedNote: 'spalla delicata' } : { id: 'n1' },
          ),
        ),
      ),
    )
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Il tuo messaggio'), 'mi fa male la spalla{Enter}')
    expect(await screen.findByText('«spalla delicata»')).toBeInTheDocument()
    const sent = () => fetch.mock.calls.filter(([path]) => path !== '/api/injuries')
    expect(sent()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Ricordalo' }))

    expect(await screen.findByText(/Me lo ricordo/)).toBeInTheDocument()
    expect(sent()[1][0]).toBe('/api/coach-notes')
    expect(JSON.parse(String(sent()[1][1]!.body))).toEqual({ text: 'spalla delicata' })
  })
})

describe('saved chats', () => {
  it('reopens one, continues it, and clears the screen when it is deleted', async () => {
    let chats = [{ id: 'c1', title: 'Come riprendo?', updatedAt: '2026-12-01T10:00:00Z' }]
    const fetch = vi.fn((path: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        chats = []
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      const body =
        path === '/api/chat'
          ? { reply: 'Ancora piano.', costUsd: 0, conversationId: 'c1' }
          : path === '/api/conversations'
            ? chats
            : [
                { role: 'user', content: 'Come riprendo?' },
                { role: 'assistant', content: 'Per gradi.' },
              ]
      return Promise.resolve(new Response(JSON.stringify(body)))
    })
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Conversazioni salvate' }))
    await user.click(await screen.findByRole('button', { name: 'Come riprendo?' }))
    expect(await screen.findByText('Per gradi.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Il tuo messaggio'), 'e poi?{Enter}')
    expect(await screen.findByText('Ancora piano.')).toBeInTheDocument()
    const sent = fetch.mock.calls.find(([path]) => path === '/api/chat')![1]!
    expect(JSON.parse(String(sent.body)).conversationId).toBe('c1')

    await user.click(screen.getByRole('button', { name: 'Conversazioni salvate' }))
    await user.click(await screen.findByRole('button', { name: 'Elimina conversazione' }))
    await user.click(screen.getByRole('button', { name: 'Sì, elimina' }))
    await vi.waitFor(() => expect(screen.queryByText('Per gradi.')).not.toBeInTheDocument())
    expect(loadChat()).toEqual([])
  })

  it('keeps the conversation buttons, disabled, while Claude writes', async () => {
    saveChat([])
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Il tuo messaggio'), 'Ciao{Enter}')

    expect(screen.getByRole('button', { name: 'Nuova conversazione' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Conversazioni salvate' })).toBeDisabled()
  })
})
