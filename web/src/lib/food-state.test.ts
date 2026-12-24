import { describe, expect, it } from 'vitest'
import { foodLabel, foodState } from './food-state'
import { food } from './test-data'

describe('the state of a food', () => {
  it('is uncooked for meat, fish, grains and legumes, unless someone says so', () => {
    expect(foodLabel(food({ name: 'Orez alb', category: 'grains_pasta', kcal: 350 }))).toBe('Orez alb · negătit')
    expect(foodLabel(food({ name: 'Năut', category: 'legumes', kcal: 130, cooked: true }))).toBe('Năut · gătit')
  })

  it('is not shown for the others', () => {
    expect(foodState(food({ name: 'Roșii', category: 'vegetables', kcal: 18 }))).toBeNull()
    expect(foodLabel(food({ name: 'Banană', category: 'fruits', kcal: 89 }))).toBe('Banană')
  })
})
