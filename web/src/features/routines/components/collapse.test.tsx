import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import type { ExerciseTemplate, RoutineEdit } from '../../../shared/types/types'
import { RoutineEditor } from './RoutineEditor'

const exercise = (templateId: string, title: string) => ({
  templateId,
  title,
  supersetId: null,
  restSeconds: 90,
  notes: [],
  sets: [
    {
      type: 'normal',
      weightKg: 40,
      reps: 8,
      repRangeStart: null,
      repRangeEnd: null,
      distanceMeters: null,
      durationSeconds: null,
      customMetric: null,
    },
  ],
})
const routine = {
  id: 'r',
  title: 'A',
  folder: null,
  updatedAt: 'x',
  exercises: [exercise('T1', 'Panca'), exercise('T2', 'Squat')],
} as unknown as RoutineEdit

afterEach(() => vi.restoreAllMocks())

describe('routine editor: folding exercises', () => {
  it('starts folded with more than one, opens on a tap and keeps it open when moved', async () => {
    render(
      <MemoryRouter>
        <RoutineEditor mode="own" original={routine} templates={[] as ExerciseTemplate[]} onSaved={() => {}} />
      </MemoryRouter>,
    )
    const toggle = () => screen.getByRole('region', { name: 'Squat' }).querySelector('.ex-toggle') as HTMLElement
    const squat = toggle()
    expect(squat).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('spinbutton', { name: 'Serie 1: ripetizioni' })).not.toBeInTheDocument()
    expect(confirmLeave()).toBe(true)

    await userEvent.click(squat)
    expect(screen.getByRole('spinbutton', { name: 'Serie 1: ripetizioni' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sposta su Squat' }))
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')

    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    expect(confirmLeave()).toBe(false)
  })
})
