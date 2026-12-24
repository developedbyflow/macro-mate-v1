import type { Food } from '@/api/types'
import i18n from '@/i18n'
import type { CategoryCode } from './categories'
import { foodName } from './food-name'

/** Foods people buy uncooked and weigh cooked by mistake. For the others the state changes little, so nobody is asked. */
const categoriesWithState: ReadonlySet<string> = new Set<CategoryCode>(['poultry', 'red_meat', 'fish_seafood', 'grains_pasta', 'legumes'])

export function hasState(category: string) {
  return categoriesWithState.has(category)
}

/** "negătit", "gătit" or null, where the state doesn't matter. */
export function foodState(food: Pick<Food, 'category' | 'cooked'>) {
  if (!hasState(food.category)) return null
  return i18n.t(food.cooked ? 'foods.state.cooked' : 'foods.state.uncooked')
}

/** For lists and wherever grams are weighed: "Orez alb · negătit". */
export function foodLabel(food: Food): string
export function foodLabel(food: Food | null | undefined): string | undefined
export function foodLabel(food: Food | null | undefined) {
  return food && [foodName(food), foodState(food)].filter(Boolean).join(' · ')
}
