import type { Food, MealItem, MealPlan, RecipeVariant, VariantIngredient } from '@/api/types'
import { gramsOfTeaspoons, nearestTeaspoons, teaspoonGrams } from './teaspoons'

export type Nutrients = {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  sodiumMg: number
}

export type Grade = 'A' | 'B' | 'C'

export const zero: Nutrients = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sodiumMg: 0 }

const keys = Object.keys(zero) as (keyof Nutrients)[]

export function add(a: Nutrients, b: Nutrients): Nutrients {
  return Object.fromEntries(keys.map((k) => [k, a[k] + b[k]])) as Nutrients
}

export function scale(n: Nutrients, factor: number): Nutrients {
  return Object.fromEntries(keys.map((k) => [k, n[k] * factor])) as Nutrients
}

export function subtract(a: Nutrients, b: Nutrients): Nutrients {
  return add(a, scale(b, -1))
}

export function sum(list: Nutrients[]): Nutrients {
  return list.reduce(add, zero)
}

export function per100(food: Food): Nutrients {
  return {
    kcal: food.kcal,
    proteinG: food.proteinG,
    carbsG: food.carbsG,
    fatG: food.fatG,
    fiberG: food.fiberG,
    sodiumMg: food.sodiumMg,
  }
}

export function forGrams(food: Food, grams: number): Nutrients {
  return scale(per100(food), grams / 100)
}

export type FoodsById = Map<string, Food>
export type VariantsById = Map<string, RecipeVariant>

export function variantTotals(variant: RecipeVariant, foods: FoodsById) {
  let total = zero
  let grams = 0
  let missing = 0
  for (const ingredient of variant.ingredients) {
    const food = foods.get(ingredient.foodId)
    if (!food) {
      missing++
      continue
    }
    total = add(total, forGrams(food, ingredient.grams))
    grams += ingredient.grams
  }
  const servings = Math.max(1, variant.servings)
  return { total, perServing: scale(total, 1 / servings), grams, gramsPerServing: grams / servings, missing }
}

/** The same recipe with a serving of about `kcalPerServing`: every ingredient grows or shrinks equally, to whole grams. */
export function scaleToKcal(variant: RecipeVariant, kcalPerServing: number, foods: FoodsById): VariantIngredient[] {
  const { perServing } = variantTotals(variant, foods)
  if (perServing.kcal <= 0) return variant.ingredients
  const factor = kcalPerServing / perServing.kcal
  // The server refuses more than 20 kg of an ingredient.
  return variant.ingredients.map((i) => {
    const grams = i.grams * factor
    const spoon = teaspoonGrams(foods.get(i.foodId))
    return { ...i, grams: Math.min(20000, spoon ? gramsOfTeaspoons(nearestTeaspoons(grams / spoon), spoon) : Math.max(1, Math.round(grams))) }
  })
}

const gradeValue: Record<Grade, number> = { A: 1, B: 2, C: 3 }

export function gradeFromValue(value: number): Grade {
  if (value < 1.5) return 'A'
  if (value < 2.5) return 'B'
  return 'C'
}

export type Grades = { glycemic: Grade | null; protein: Grade | null; volume: Grade | null }

function asGrade(value: string | null | undefined): Grade | null {
  return value === 'A' || value === 'B' || value === 'C' ? value : null
}

/** The least protein for an A and for a B, so vegetables don't get an A just for having few calories. */
const enoughProtein = { in100g: { A: 8, B: 5 }, inServing: { A: 15, B: 8 } }

function gradeProtein(n: Nutrients, enough: { A: number; B: number }): Grade | null {
  if (n.kcal <= 0) return null
  const shareOfKcal = (n.proteinG * 4) / n.kcal
  if (shareOfKcal >= 0.3 && n.proteinG >= enough.A) return 'A'
  if (shareOfKcal >= 0.15 && n.proteinG >= enough.B) return 'B'
  return 'C'
}

/** For a food, from its values in 100 g. */
export function proteinGrade(per100g: Nutrients) {
  return gradeProtein(per100g, enoughProtein.in100g)
}

export function volumeGrade(n: Nutrients, grams = 100): Grade | null {
  if (grams <= 0) return null
  const kcalPer100g = (n.kcal / grams) * 100
  return kcalPer100g <= 150 ? 'A' : kcalPer100g <= 400 ? 'B' : 'C'
}

export function foodGrades(food: Food): Grades {
  const n = per100(food)
  return { glycemic: asGrade(food.glycemicGrade), protein: proteinGrade(n), volume: volumeGrade(n) }
}

export function variantGrades(variant: RecipeVariant, foods: FoodsById): Grades {
  let carbs = 0
  let carbsWeighted = 0
  let total = sum([])
  let grams = 0

  for (const ingredient of variant.ingredients) {
    const food = foods.get(ingredient.foodId)
    if (!food) continue
    const n = forGrams(food, ingredient.grams)
    total = add(total, n)
    grams += ingredient.grams
    const glycemic = asGrade(food.glycemicGrade)
    if (glycemic) {
      carbs += n.carbsG
      carbsWeighted += n.carbsG * gradeValue[glycemic]
    }
  }

  const servings = Math.max(1, variant.servings)
  const carbsPerServing = carbs / servings
  const glycemic: Grade | null = variant.ingredients.length === 0 ? null : carbsPerServing < 5 ? 'A' : gradeFromValue(carbsWeighted / carbs)
  // By serving, not by 100 g: the water in a shake or a soup takes no protein away.
  const protein = gradeProtein(scale(total, 1 / servings), enoughProtein.inServing)
  return { glycemic, protein, volume: volumeGrade(total, grams) }
}

export function mealItemNutrients(item: MealItem, foods: FoodsById, variants: VariantsById): Nutrients {
  if (item.kind === 'variant' && item.variantId) {
    const variant = variants.get(item.variantId)
    if (!variant) return zero
    return scale(variantTotals(variant, foods).perServing, item.servings ?? 1)
  }
  if (item.kind === 'food' && item.foodId) {
    const food = foods.get(item.foodId)
    if (!food) return zero
    return forGrams(food, item.grams ?? 0)
  }
  return zero
}

export function mealTotals(items: MealItem[], foods: FoodsById, variants: VariantsById) {
  return sum(items.map((item) => mealItemNutrients(item, foods, variants)))
}

export function planTotals(plan: MealPlan, foods: FoodsById, variants: VariantsById) {
  const meals = plan.meals.map((meal) => mealTotals(meal.items, foods, variants))
  return { meals, total: sum(meals) }
}

export type Alternative = { food: Food; grams: number }

export type Exclusions = { foodIds: Set<string>; categories: Set<string> }

function composition(food: Food) {
  if (food.kcal <= 0) return { p: 0, c: 0, f: 0 }
  return {
    p: (food.proteinG * 4) / food.kcal,
    c: (food.carbsG * 4) / food.kcal,
    f: (food.fatG * 9) / food.kcal,
  }
}

export function foodDistance(a: Food, b: Food) {
  const ca = composition(a)
  const cb = composition(b)
  const density = a.kcal > 0 && b.kcal > 0 ? Math.abs(Math.log(a.kcal / b.kcal)) : 1
  return Math.abs(ca.p - cb.p) + Math.abs(ca.c - cb.c) + Math.abs(ca.f - cb.f) + 0.2 * density
}

export function alternativesFor(food: Food, grams: number, all: Food[], exclusions: Exclusions, pantry: Set<string> = new Set(), count = 2): Alternative[] {
  return all
    .filter(
      (candidate) =>
        candidate.id !== food.id &&
        candidate.deletedAt == null &&
        candidate.category === food.category &&
        !exclusions.foodIds.has(candidate.id) &&
        !exclusions.categories.has(candidate.category),
    )
    .map((candidate) => ({ candidate, distance: foodDistance(food, candidate), inPantry: pantry.has(candidate.id) }))
    .sort((a, b) => Number(b.inPantry) - Number(a.inPantry) || a.distance - b.distance)
    .slice(0, count)
    .map(({ candidate }) => ({
      food: candidate,
      grams: food.kcal > 0 && candidate.kcal > 0 ? Math.round((grams * food.kcal) / candidate.kcal) : grams,
    }))
}

export function isExcluded(food: Food, exclusions: Exclusions) {
  return exclusions.foodIds.has(food.id) || exclusions.categories.has(food.category)
}

/** From the smallest serving to the largest. */
export function byKcal(variants: RecipeVariant[], foods: FoodsById) {
  const kcalOf = (variant: RecipeVariant) => variantTotals(variant, foods).perServing.kcal
  return [...variants].sort((a, b) => kcalOf(a) - kcalOf(b))
}
