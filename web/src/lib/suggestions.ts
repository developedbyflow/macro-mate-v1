import type { JournalEntry } from '@/api/types'
import type { PickedItem } from '@/components/app/item-picker'
import { mealKey, sameMeal } from './meals'
import { mealTotals, scale, variantTotals, type FoodsById, type Nutrients, type VariantsById } from './nutrition'
import type { Target } from './targets'

export type Dish = Exclude<PickedItem, { kind: 'food' }>

/** What a recipe or a saved meal should bring. Without a protein target, only the calories count. */
export type Need = { kcal: number; proteinG: number | null }

export type Suggestion = {
  dish: Dish
  nutrients: Nutrients
  /** The foods that aren't in the pantry, or null when the pantry isn't used. */
  missing: string[] | null
}

type Context = {
  foods: FoodsById
  variants: VariantsById
  pantry: Set<string>
  favoriteRecipeIds: Set<string>
  journal: JournalEntry[]
}

/** The usual part of a day's calories. A meal with a name of your own gets a quarter. */
const shares = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1, extra: 0.1 }

function shareOf(label: string) {
  const key = mealKey(label)
  return key ? shares[key] : 0.25
}

/**
 * What is left today, split between `meal` and the other meals still to be eaten. A meal gets at most 1.5 times
 * its usual part of the day, so that a late snack isn't asked to make up for everything.
 */
export function needFor(meal: string, ahead: string[], target: Target, eaten: Nutrients): Need | null {
  const left = target.kcal - eaten.kcal
  if (left <= 0) return null
  const own = shareOf(meal)
  const all = ahead.filter((label) => !sameMeal(label, meal)).reduce((total, label) => total + shareOf(label), own)
  const kcal = Math.min((left * own) / all, 1.5 * own * target.kcal)
  return { kcal, proteinG: target.proteinG != null ? (Math.max(0, target.proteinG - eaten.proteinG) * kcal) / left : null }
}

/** The best fits first. A recipe appears once, with its best variant and number of servings. */
export function suggest(dishes: Dish[], need: Need, context: Context, count = 5): Suggestion[] {
  const { foods, variants, pantry, favoriteRecipeIds, journal } = context
  const eatenVariants = new Set(journal.map((e) => e.variantId).filter((id) => id != null))

  function rate(dish: Dish) {
    const nutrients = nutrientsOf(dish, foods, variants)
    const foodIds = [...foodIdsOf(dish, variants)]
    const missing = pantry.size > 0 ? foodIds.filter((id) => !pantry.has(id)) : null

    let score = Math.abs(nutrients.kcal - need.kcal) / need.kcal
    if (need.proteinG) score += (0.5 * Math.max(0, need.proteinG - nutrients.proteinG)) / need.proteinG
    if (missing) score -= 0.2 * (1 - missing.length / Math.max(1, foodIds.length))
    if (dish.kind === 'variant' && favoriteRecipeIds.has(dish.recipe.id)) score -= 0.1
    if (variantIdsOf(dish).some((id) => eatenVariants.has(id))) score += 0.3
    return { dish, nutrients, missing, score }
  }

  const best = new Map<string, ReturnType<typeof rate>>()
  for (const dish of dishes.flatMap(withServings)) {
    const rated = rate(dish)
    if (rated.nutrients.kcal <= 0 || rated.nutrients.kcal > need.kcal * 1.1) continue
    const key = dish.kind === 'variant' ? dish.recipe.id : dish.meal.id
    const previous = best.get(key)
    if (!previous || rated.score < previous.score) best.set(key, rated)
  }
  return [...best.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map(({ dish, nutrients, missing }) => ({ dish, nutrients, missing }))
}

function withServings(dish: Dish): Dish[] {
  return dish.kind === 'variant' ? [1, 1.5, 2].map((servings) => ({ ...dish, servings })) : [dish]
}

function nutrientsOf(dish: Dish, foods: FoodsById, variants: VariantsById): Nutrients {
  return dish.kind === 'variant' ? scale(variantTotals(dish.variant, foods).perServing, dish.servings) : mealTotals(dish.meal.items, foods, variants)
}

function variantIdsOf(dish: Dish): string[] {
  return dish.kind === 'variant' ? [dish.variant.id] : dish.meal.items.flatMap((item) => item.variantId ?? [])
}

function foodIdsOf(dish: Dish, variants: VariantsById): Set<string> {
  const simple = dish.kind === 'meal' ? dish.meal.items.flatMap((item) => item.foodId ?? []) : []
  const cooked = variantIdsOf(dish).flatMap((id) => variants.get(id)?.ingredients.map((i) => i.foodId) ?? [])
  return new Set([...simple, ...cooked])
}
