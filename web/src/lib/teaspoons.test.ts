import { describe, expect, it } from 'vitest'
import { scaleToKcal } from './nutrition'
import { amountLabel, gramsOfTeaspoons, nearestTeaspoons, stepTeaspoons, teaspoonGrams } from './teaspoons'
import { food, variant } from './test-data'

const inTeaspoons = (name: string, grams: number, category = 'sauces_condiments') =>
  food({ name, category, kcal: 0, portions: [{ name: 'lingurita', nameEn: 'teaspoon', grams }] })
const salt = inTeaspoons('Sare', 6)
const pepper = inTeaspoons('Piper negru', 2.3)
const ketchup = food({ name: 'Ketchup', category: 'sauces_condiments', kcal: 84 })

describe('spices in teaspoons', () => {
  it('needs the weight of a teaspoon, so sauces and oil stay in grams', () => {
    expect(teaspoonGrams(salt)).toBe(6)
    expect(teaspoonGrams({ ...salt, portions: [{ name: 'Linguriță', nameEn: null, grams: 5 }] })).toBe(5)
    expect(teaspoonGrams(ketchup)).toBeNull()
    expect(teaspoonGrams(inTeaspoons('Ulei', 4.5, 'oils_fats'))).toBeNull()
    expect(teaspoonGrams(undefined)).toBeNull()
  })

  it('writes the closest fraction, with the real grams', () => {
    expect(amountLabel(salt, 2)).toMatch(/^⅓ \S+ · 2 g$/)
    expect(amountLabel(pepper, 1)).toMatch(/^½ \S+ · 1 g$/)
    expect(amountLabel(salt, 15)).toMatch(/^2½ \S+ · 15 g$/)
    expect(amountLabel(ketchup, 20)).toBe('20 g')
  })

  it('goes up and down through the same amounts, for any spice', () => {
    const up = [1 / 8, 1 / 4, 1 / 3, 1 / 2, 3 / 4, 1, 1.5, 2, 2.5]
    for (const spoon of [1.8, 2.3, 2.4, 3.1, 6]) {
      up.slice(0, -1).forEach((count, i) => {
        // From the rounded grams, as the buttons do.
        expect(stepTeaspoons(gramsOfTeaspoons(count, spoon) / spoon, true)).toBe(up[i + 1])
        expect(stepTeaspoons(gramsOfTeaspoons(up[i + 1], spoon) / spoon, false)).toBe(count)
      })
    }
    expect(stepTeaspoons(1 / 8, false)).toBe(1 / 8)
    expect(nearestTeaspoons(0.01)).toBe(1 / 8)
  })

  it('keeps an amount someone can measure when the recipe grows', () => {
    const rice = food({ name: 'Orez', category: 'grains_pasta', kcal: 350 })
    const foods = new Map([rice, salt, pepper].map((f) => [f.id, f]))
    const half = variant({ recipeId: 'r', ingredients: [{ foodId: rice.id, grams: 100 }, { foodId: salt.id, grams: 1.5 }, { foodId: pepper.id, grams: 0.3 }] })
    expect(scaleToKcal(half, 700, foods).map((i) => i.grams)).toEqual([200, 3, 0.6])
  })
})
