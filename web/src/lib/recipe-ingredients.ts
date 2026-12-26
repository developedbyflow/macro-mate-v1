import type { Food, Recipe, VariantIngredient } from '@/api/types'
import { mainPortion } from './portions'

/** Spices, oils and sauces, which go on another ingredient. */
export const seasoningCategories: ReadonlySet<string> = new Set(['sauces_condiments', 'oils_fats'])

/** An ingredient of the recipe, with what goes on it. */
export type IngredientGroup = { foodId: string; seasonings: string[] }

type RecipeIngredients = Pick<Recipe, 'ingredientFoodIds' | 'seasonings'>

export function ingredientGroups(recipe: RecipeIngredients): IngredientGroup[] {
  // An older version of the app can remove an ingredient and leave its seasonings behind.
  const ids = new Set(recipe.ingredientFoodIds)
  const known = (recipe.seasonings ?? []).filter((s) => ids.has(s.foodId) && ids.has(s.forFoodId))
  const nested = new Set(known.map((s) => s.foodId))
  const seasonings = known.filter((s) => !nested.has(s.forFoodId))
  return recipe.ingredientFoodIds
    .filter((id) => !seasonings.some((s) => s.foodId === id))
    .map((foodId) => ({ foodId, seasonings: seasonings.filter((s) => s.forFoodId === foodId).map((s) => s.foodId) }))
}

/** `ingredientFoodIds` keeps all the foods, also the seasonings: the diet and the exclusions look only there. */
export function groupsToSave(groups: IngredientGroup[]): RecipeIngredients {
  return {
    ingredientFoodIds: [...new Set(groups.flatMap((g) => [g.foodId, ...g.seasonings]))],
    seasonings: groups.flatMap((g) => g.seasonings.map((foodId) => ({ foodId, forFoodId: g.foodId }))),
  }
}

/** One that was an ingredient of its own moves here, together with what was on it. */
export function addSeasoning(groups: IngredientGroup[], forFoodId: string, foodId: string): IngredientGroup[] {
  if (foodId === forFoodId) return groups
  const moved = groups.find((g) => g.foodId === foodId)?.seasonings ?? []
  return groups
    .filter((g) => g.foodId !== foodId)
    .map((g) => (g.foodId === forFoodId ? { ...g, seasonings: [...new Set([...g.seasonings, foodId, ...moved])].filter((id) => id !== forFoodId) } : g))
}

export function removeSeasoning(groups: IngredientGroup[], forFoodId: string, foodId: string): IngredientGroup[] {
  return groups.map((g) => (g.foodId === forFoodId ? { ...g, seasonings: g.seasonings.filter((id) => id !== foodId) } : g))
}

const isSalt = (food: Food | undefined) => (food?.sodiumMg ?? 0) > 10000

/** What to start from: 100 g would be a lot of oil, and far too much salt. */
export function seasoningGrams(food: Food | undefined) {
  if (isSalt(food)) return 1
  const portion = mainPortion(food)
  return portion && portion.grams <= 20 ? portion.grams : 5
}

export function seasoningStep(food: Food | undefined) {
  return isSalt(food) ? 1 : 5
}

/** The ingredients of the recipe, for a new variant. */
export function startingIngredients(recipe: RecipeIngredients, foods: ReadonlyMap<string, Food>): VariantIngredient[] {
  return ingredientGroups(recipe).flatMap(({ foodId, seasonings }) => [
    { foodId, grams: mainPortion(foods.get(foodId))?.grams ?? 100, forFoodId: null },
    ...seasonings.map((id) => ({ foodId: id, grams: seasoningGrams(foods.get(id)), forFoodId: foodId })),
  ])
}

/** The places in the list of a variant's ingredients: each main one, with those of its seasonings. */
export function variantGroups(ingredients: VariantIngredient[]): { index: number; seasonings: number[] }[] {
  const mains = new Map<string, number>()
  ingredients.forEach((x, index) => {
    if (x.forFoodId == null && !mains.has(x.foodId)) mains.set(x.foodId, index)
  })
  // One whose ingredient is gone stands on its own.
  const mainOf = (x: VariantIngredient) => (x.forFoodId == null ? undefined : mains.get(x.forFoodId))
  return ingredients.flatMap((x, index) =>
    mainOf(x) !== undefined ? [] : [{ index, seasonings: ingredients.flatMap((s, i) => (mainOf(s) === index ? [i] : [])) }],
  )
}

/** One that is already in that place gets the new grams. */
export function putInVariant(ingredients: VariantIngredient[], foodId: string, grams: number, forFoodId: string | null = null): VariantIngredient[] {
  const at = ingredients.findIndex((x) => x.foodId === foodId && (x.forFoodId ?? null) === forFoodId)
  return at < 0 ? [...ingredients, { foodId, grams, forFoodId }] : ingredients.map((x, i) => (i === at ? { ...x, grams } : x))
}

/** With its seasonings, when it has any. */
export function removeFromVariant(ingredients: VariantIngredient[], index: number): VariantIngredient[] {
  const gone = new Set([index, ...(variantGroups(ingredients).find((g) => g.index === index)?.seasonings ?? [])])
  return ingredients.filter((_, i) => !gone.has(i))
}

/** The seasonings stay, on the new food. */
export function swapInVariant(ingredients: VariantIngredient[], index: number, foodId: string, grams: number): VariantIngredient[] {
  const seasonings = variantGroups(ingredients).find((g) => g.index === index)?.seasonings ?? []
  return ingredients.map((x, i) => (i === index ? { ...x, foodId, grams } : seasonings.includes(i) ? { ...x, forFoodId: foodId } : x))
}
