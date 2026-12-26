import { describe, expect, it } from 'vitest'
import { goalOf, gramsChanges, isOff } from './variant-goal'

describe('what the name of a variant asks for', () => {
  it('finds the calories', () => {
    for (const name of ['Varianta 600kcal', '600 kcal', 'Varianta de 600 de calorii', '600 calories', 'Varianta 600', '600', 'Mare, 600 kcal']) {
      expect(goalOf(name), name).toEqual({ kcal: 600, themed: false })
    }
    expect(goalOf('1.200 kcal')).toEqual({ kcal: 1200, themed: false })
  })

  it('finds the theme, with or without calories', () => {
    expect(goalOf('High protein')).toEqual({ kcal: null, themed: true })
    expect(goalOf('Sățios')).toEqual({ kcal: null, themed: true })
    expect(goalOf('Low carb 600 kcal')).toEqual({ kcal: 600, themed: true })
    expect(goalOf('600 kcal, pre-workout')).toEqual({ kcal: 600, themed: true })
  })

  it('does not take other numbers for calories', () => {
    expect(goalOf('50 g proteine')).toEqual({ kcal: null, themed: true })
    expect(goalOf('Cu 200g curcan')).toEqual({ kcal: null, themed: true })
    expect(goalOf('Varianta 2')).toEqual({ kcal: null, themed: false })
    expect(goalOf('Varianta 9000 kcal').kcal).toBeNull()
    expect(goalOf('')).toEqual({ kcal: null, themed: false })
  })

  it('lets a few calories pass, because grams are whole', () => {
    expect(isOff(601, 600)).toBe(false)
    expect(isOff(595, 600)).toBe(false)
    expect(isOff(650, 600)).toBe(true)
  })
})

it('lists only the grams that change', () => {
  const from = [{ foodId: 'turkey', grams: 225 }, { foodId: 'salt', grams: 1 }]
  expect(gramsChanges(from, [{ foodId: 'turkey', grams: 280 }, { foodId: 'salt', grams: 1 }])).toEqual([{ foodId: 'turkey', from: 225, to: 280 }])
})
