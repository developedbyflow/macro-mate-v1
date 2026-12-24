import type { Food, FoodDemand } from '@/api/types'
import { normalize } from './search'

/** From how many kitchens a food is worth the admin's time without anyone proposing it. */
export const minKitchens = 3

/** What the admin sees first. The rest are behind "Show all". */
export function needsAnswer(row: FoodDemand) {
  return !row.inBase && (row.proposed || row.kitchens >= minKitchens)
}

export function baseFoods(foods: Food[]) {
  return foods.filter((food) => food.kitchenId == null && !food.deletedAt)
}

const sameName = (a: string, b: string) => normalize(a).replace(/\s+/g, ' ') === normalize(b).replace(/\s+/g, ' ')

/** The same rule as on the server: the barcode decides or, without one, the name. */
export function isInBase(food: Food, foods: Food[]) {
  return baseFoods(foods).some((other) => (food.barcode ? other.barcode === food.barcode : sameName(other.name, food.name)))
}
