import { describe, expect, it } from 'vitest'
import type { FoodDemand } from '@/api/types'
import { needsAnswer } from './base-foods'

describe('needsAnswer', () => {
  const row = (over: Partial<FoodDemand>) => ({ kitchens: 1, inBase: false, ...over }) as FoodDemand

  it('shows foods from at least 3 kitchens', () => {
    expect(needsAnswer(row({ kitchens: 2 }))).toBe(false)
    expect(needsAnswer(row({ kitchens: 3 }))).toBe(true)
  })

  it('leaves out what is already in the base', () => {
    expect(needsAnswer(row({ kitchens: 5, inBase: true }))).toBe(false)
  })
})
