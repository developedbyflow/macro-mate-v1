import type { Food, FoodDemand } from '@/api/types'

/** From how many kitchens a food is worth the admin's time. */
export const minKitchens = 3

/** What the admin sees first. The rest are behind "Show all". */
export function needsAnswer(row: FoodDemand) {
  return !row.inBase && row.kitchens >= minKitchens
}

export function baseFoods(foods: Food[]) {
  return foods.filter((food) => food.kitchenId == null && !food.deletedAt)
}
