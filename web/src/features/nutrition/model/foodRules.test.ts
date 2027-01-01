import { describe, expect, it } from 'vitest'
import { mealNow } from './foodRules'

describe('mealNow', () => {
  it('chooses the expected meal at each time boundary', () => {
    expect([10, 11, 14, 15, 17, 18, 21, 22].map(mealNow)).toEqual([
      'BREAKFAST',
      'LUNCH',
      'LUNCH',
      'SNACK',
      'SNACK',
      'DINNER',
      'DINNER',
      'SNACK',
    ])
  })
})
