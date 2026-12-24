import { describe, expect, it } from 'vitest'
import type { FoodDemand } from '@/api/types'
import { isInBase, needsAnswer } from './base-foods'
import { food } from './test-data'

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

describe('isInBase', () => {
  const base = food({ name: 'Brânză  de vaci', category: 'dairy', kcal: 85, barcode: '5941' })

  it('compares barcodes when the food has one', () => {
    expect(isInBase(food({ name: 'Altceva', category: 'dairy', kcal: 85, kitchenId: 'k', barcode: '5941' }), [base])).toBe(true)
    expect(isInBase(food({ name: 'Brânză de vaci', category: 'dairy', kcal: 85, kitchenId: 'k', barcode: '7777' }), [base])).toBe(false)
  })

  it('compares names without accents, capitals or extra spaces otherwise', () => {
    expect(isInBase(food({ name: 'branza de VACI', category: 'dairy', kcal: 85, kitchenId: 'k' }), [base])).toBe(true)
  })

  it('keeps the cooked food apart from the uncooked one', () => {
    const rice = { name: 'Orez alb', category: 'grains_pasta', kcal: 130 }
    expect(isInBase(food({ ...rice, cooked: true, kitchenId: 'k' }), [food(rice)])).toBe(false)
    expect(isInBase(food({ ...rice, kitchenId: 'k' }), [food(rice)])).toBe(true)
  })

  it('ignores foods of kitchens and deleted ones', () => {
    const mine = food({ name: 'Zacuscă', category: 'vegetables', kcal: 90, kitchenId: 'k' })
    expect(isInBase(mine, [mine, food({ name: 'Zacuscă', category: 'vegetables', kcal: 90, deletedAt: '2026-10-05T00:00:00Z' })])).toBe(false)
  })
})
