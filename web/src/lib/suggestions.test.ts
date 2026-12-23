import { describe, expect, it } from 'vitest'
import type { JournalEntry, Recipe, RecipeVariant, SavedMeal } from '@/api/types'
import { zero } from './nutrition'
import { needFor, suggest, type Dish } from './suggestions'
import { food, variant } from './test-data'

const chicken = food({ name: 'Pui', category: 'white_meat', kcal: 100, proteinG: 20 })
const rice = food({ name: 'Orez', category: 'cereals_pasta', kcal: 100, proteinG: 2 })
const foods = new Map([chicken, rice].map((f) => [f.id, f]))

const dish = (recipeId: string, foodId: string, grams: number): Dish & { kind: 'variant' } => ({
  kind: 'variant',
  recipe: { id: recipeId, name: recipeId } as Recipe,
  variant: variant({ recipeId, ingredients: [{ foodId, grams }] }),
  servings: 1,
})

function names(dishes: Dish[], need: { kcal: number; proteinG: number | null }, more: { pantry?: string[]; favorites?: string[]; eaten?: RecipeVariant[] } = {}) {
  const variants = new Map(dishes.flatMap((d) => (d.kind === 'variant' ? [[d.variant.id, d.variant] as const] : [])))
  return suggest(dishes, need, {
    foods,
    variants,
    pantry: new Set(more.pantry),
    favoriteRecipeIds: new Set(more.favorites),
    journal: (more.eaten ?? []).map((v) => ({ variantId: v.id }) as JournalEntry),
  }).map((s) => (s.dish.kind === 'variant' ? `${s.dish.recipe.name} x${s.dish.servings}` : s.dish.meal.name))
}

describe('needFor', () => {
  const target = { kcal: 2000, proteinG: 150 }
  const eaten = (kcal: number, proteinG: number) => ({ ...zero, kcal, proteinG })

  it('splits what is left between the meals still ahead', () => {
    const need = needFor('Prânz', ['Prânz', 'Cină', 'Gustare'], target, eaten(500, 30))
    expect(need?.kcal).toBeCloseTo((1500 * 0.35) / 0.75)
    expect(need?.proteinG).toBeCloseTo((120 * 0.35) / 0.75)
  })

  it('counts the chosen meal once, in either language', () => {
    expect(needFor('Dinner', ['Cină'], target, eaten(1500, 110))).toEqual({ kcal: 500, proteinG: 40 })
  })

  it('does not ask a late snack to make up for the whole day', () => {
    const need = needFor('Gustare', ['Gustare'], target, eaten(0, 0))
    expect(need?.kcal).toBeCloseTo(300)
    expect(need?.proteinG).toBeCloseTo(22.5)
  })

  it('has nothing to suggest once the target is reached', () => {
    expect(needFor('Cină', ['Cină'], target, eaten(2000, 90))).toBeNull()
  })
})

describe('suggest', () => {
  const need = { kcal: 500, proteinG: null }

  it('puts the closest calories first and leaves out what is too much', () => {
    expect(names([dish('a', rice.id, 260), dish('b', rice.id, 500), dish('c', rice.id, 700)], need)).toEqual(['b x1', 'a x2'])
  })

  it('shows a recipe once, with its best variant', () => {
    expect(names([dish('a', rice.id, 400), dish('a', rice.id, 490)], need)).toEqual(['a x1'])
  })

  it('prefers the dish that brings the protein', () => {
    expect(names([dish('rice', rice.id, 500), dish('chicken', chicken.id, 480)], { kcal: 500, proteinG: 40 })).toEqual(['chicken x1', 'rice x1'])
  })

  it('prefers what is in the pantry, then favorites', () => {
    const dishes = [dish('rice', rice.id, 500), dish('chicken', chicken.id, 480)]
    expect(names(dishes, need)[0]).toBe('rice x1')
    expect(names(dishes, need, { pantry: [chicken.id] })[0]).toBe('chicken x1')
    expect(names(dishes, need, { favorites: ['chicken'] })[0]).toBe('chicken x1')
  })

  it('moves down what was already eaten today', () => {
    const [first, second] = [dish('first', rice.id, 500), dish('second', rice.id, 450)]
    expect(names([first, second], need, { eaten: [first.variant] })).toEqual(['second x1', 'first x1'])
  })

  it('tells which foods of a saved meal are missing from the pantry', () => {
    const cooked = variant({ recipeId: 'r', ingredients: [{ foodId: chicken.id, grams: 200 }] })
    const meal = {
      id: 'm',
      name: 'Prânz rapid',
      items: [
        { id: '1', kind: 'variant', variantId: cooked.id, servings: 1, foodId: null, grams: null },
        { id: '2', kind: 'food', variantId: null, servings: null, foodId: rice.id, grams: 200 },
      ],
    } as SavedMeal
    const context = { foods, variants: new Map([[cooked.id, cooked]]), favoriteRecipeIds: new Set<string>(), journal: [] }

    const [suggestion] = suggest([{ kind: 'meal', meal }], need, { ...context, pantry: new Set([rice.id]) })

    expect(suggestion.nutrients.kcal).toBeCloseTo(400)
    expect(suggestion.missing).toEqual([chicken.id])
    expect(suggest([{ kind: 'meal', meal }], need, { ...context, pantry: new Set() })[0].missing).toBeNull()
  })
})
