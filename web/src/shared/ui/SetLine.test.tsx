import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SetLine } from './SetLine'

const set = {
  completedAt: null,
  previous: null,
  type: 'normal',
  rpe: null,
  weightKg: null,
  reps: 8,
  durationSeconds: null,
  distanceMeters: null,
}

it('says the target alone, with nothing hanging after it', () => {
  const { container } = render(
    <SetLine id="s" number={1} set={{ ...set, target: '8-12' }} kind="weight_reps" onChange={vi.fn()} />,
  )
  expect(container.querySelector('summary .mute')?.textContent).toBe('obiettivo 8-12 rip.')
})
