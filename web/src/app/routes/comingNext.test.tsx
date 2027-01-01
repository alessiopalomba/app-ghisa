import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChatPage, INJURY_STARTERS, STARTERS } from '../../features/coach/pages/ChatPage'
import { AuthGate } from '../../shared/api/AuthGate'
import { addDays, dayKey } from '../../shared/model/calendar'
import { dayName } from '../../shared/model/week'
import { clearWorkouts } from '../../shared/offline/workoutStore'
import { TodayPlan } from '../../shared/ui/TodayPlan'
import { App } from '../App'

const today = dayKey(new Date())
const later = addDays(today, 2)
const planned = {
  date: later,
  session: { id: 's-1', weekday: null, time: '18:00:00', kind: 'ROUTINE', routineId: 'r-2' },
  title: 'Tirata',
  status: 'PENDING',
  movedTo: null,
  recovery: false,
  recoverOn: null,
  recover: null,
  movedFrom: null,
}
const set = { type: 'normal', weightKg: 40, reps: 8 }
const routine = {
  id: 'r-1',
  title: 'Spinta',
  updatedAt: '',
  exercises: [
    { templateId: 'T1', title: 'Bench Press', supersetId: null, restSeconds: 90, notes: [], sets: [set, set] },
  ],
}

/** An invented backend; `offline`: writes do not get through. */
function backend(answers: Record<string, unknown>, offline = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT' && offline) return Promise.reject(new TypeError('offline'))
      return Promise.resolve(new Response(JSON.stringify(answers[url.split('?')[0]] ?? [])))
    }),
  )
}

afterEach(() => {
  clearWorkouts()
  vi.unstubAllGlobals()
})

describe('a day without training', () => {
  const show = () =>
    render(
      <MemoryRouter>
        <TodayPlan />
      </MemoryRouter>,
    )

  it('says when the next workout is', async () => {
    backend({ '/api/week/agenda': { today, items: [planned] } })
    show()

    expect(await screen.findByText("Oggi non c'è niente in programma.")).toBeInTheDocument()
    expect(screen.getByText(`Prossimo allenamento: ${dayName(later)}, «Tirata».`)).toBeInTheDocument()
  })

  it('without a program leads to «Prepara tutto»', async () => {
    backend({ '/api/week/agenda': { today, items: [] } })
    show()

    expect(await screen.findByRole('link', { name: 'Prepara tutto' })).toHaveAttribute('href', '/guida/allenamento')
    expect(screen.queryByText(/Prossimo allenamento/)).toBeNull()
  })
})

describe('after a workout', () => {
  const finish = async (role: string, offline: boolean) => {
    backend(
      {
        '/api/me': { login: true, email: 'a@example.com', name: 'A', role },
        '/api/routines/r-1': routine,
        '/api/exercise-templates': [{ id: 'T1', title: 'Bench Press', type: 'weight_reps' }],
        '/api/week/agenda': { today, items: [planned] },
        '/api/account/data': { empty: false },
      },
      offline,
    )
    render(
      <MemoryRouter initialEntries={['/allenati/r-1']}>
        <AuthGate>
          <App />
        </AuthGate>
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    await screen.findByRole('heading', { name: 'Ben fatto!' })
  }

  it('without network says it is kept on the phone, what was done and what comes next', async () => {
    await finish('USER', true)

    expect(screen.getByText('«Spinta»: 1 serie completata in 1 esercizio.')).toBeInTheDocument()
    expect(screen.getByText("È salvato sul telefono: lo invio appena c'è rete.")).toBeInTheDocument()
    expect(await screen.findAllByText(/Prossimo allenamento: .*«Tirata»/)).not.toHaveLength(0)
    expect(screen.queryByText(/commento del coach/)).toBeNull()
    expect(document.activeElement).not.toBe(document.body)
  })

  it('once sent points the administrator to the debrief, and says it once', async () => {
    await finish('ADMIN', false)

    const link = await screen.findByRole('link', { name: 'allenamento' })
    expect(link.getAttribute('href')).toMatch(/^\/allenamenti\/[0-9a-f-]{36}$/)
    expect(screen.queryByText(/salvato sul telefono: lo invio/)).toBeNull()
    expect(screen.queryByText('Allenamento inviato.')).toBeNull()
  })
})

describe('suggested questions', () => {
  const show = (injuries: unknown[]) => {
    backend({ '/api/injuries': injuries, '/api/conversations': [] })
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )
  }

  it('leave injuries out when none is open', async () => {
    show([{ status: 'RESOLVED' }])

    expect(await screen.findByRole('button', { name: STARTERS[0] })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button', { name: /infortunio/ })).toBeNull()
  })

  it('ask about the injury while one is open', async () => {
    show([{ status: 'RECOVERING' }])

    expect(await screen.findByRole('button', { name: INJURY_STARTERS[0] })).toBeInTheDocument()
  })
})
