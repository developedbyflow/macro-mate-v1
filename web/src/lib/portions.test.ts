import { describe, expect, it } from 'vitest'
import { mainPortion, portionLabel, withPortion } from './portions'
import { food } from './test-data'

const piece = { name: null, nameEn: null, grams: 55 }

describe('portions', () => {
  it('adds a named one, or changes its weight when it is already there', () => {
    const one = withPortion([piece], ' Cană  Mare ', 200)
    expect(one).toEqual([piece, { name: 'cana mare', nameEn: null, grams: 200 }])
    expect(withPortion(one, 'cana mare', 250)).toEqual([piece, { name: 'cana mare', nameEn: null, grams: 250 }])
    expect(withPortion(one, '', 60)[0].grams).toBe(60)
  })

  it('are counted by name, or in pieces without one', () => {
    expect(portionLabel(piece, 2, 'eggs')).toBe('2 buc')
    expect(portionLabel({ ...piece, name: 'pumn' }, 1, 'grains_pasta')).toBe('pumn')
    expect(portionLabel({ ...piece, name: 'pumn' }, 2, 'grains_pasta')).toBe('2 × pumn')
  })

  it('start with the main one', () => {
    expect(mainPortion(food({ name: 'Ou', category: 'eggs', kcal: 143, portions: [piece, { ...piece, name: 'mare', grams: 65 }] }))).toBe(piece)
    expect(mainPortion(undefined)).toBeUndefined()
  })
})
