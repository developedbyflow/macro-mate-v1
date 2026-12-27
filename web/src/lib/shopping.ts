import type { Food, MealPlan, Recipe, RecipeVariant, ShoppingList } from '@/api/types'
import i18n, { locale } from '@/i18n'
import { foodLabel } from './food-state'
import { mainPortion, portionLabel } from './portions'
import { teaspoonGrams } from './teaspoons'

export type ShoppingItem = {
  key: string
  foodId: string
  name: string
  grams: number
  /** How many of the main portion of the food, like "10 buc". */
  units: string | null
}

export type ShoppingGroup = {
  key: string
  title: string
  subtitle: string | null
  items: ShoppingItem[]
}

type Lookups = {
  plans: Map<string, MealPlan>
  variants: Map<string, RecipeVariant>
  recipes: Map<string, Recipe>
  foods: Map<string, Food>
}

export const simpleGroupKey = 'simple'

/**
 * What ticking or unticking an item does to the pantry. What you buy goes in; unticking takes out only what this
 * page has just put in, so a wrong tap is undone but an old list can be cleared and used again.
 */
export function pantryChange(item: ShoppingItem, ticked: boolean, state: { checkedKeys: string[]; pantry: Set<string>; justAdded: Set<string> }) {
  if (ticked) return state.pantry.has(item.foodId) ? null : 'add'
  const stillTicked = state.checkedKeys.some((key) => key !== item.key && key.endsWith(`:${item.foodId}`))
  return state.justAdded.has(item.foodId) && !stillTicked ? 'remove' : null
}

export function buildShoppingList(list: ShoppingList, lookups: Lookups): ShoppingGroup[] {
  const groups = new Map<string, { title: string; variantNames: Set<string>; grams: Map<string, number> }>()

  function addGrams(groupKey: string, title: string, variantName: string | null, foodId: string, grams: number) {
    let group = groups.get(groupKey)
    if (!group) {
      group = { title, variantNames: new Set(), grams: new Map() }
      groups.set(groupKey, group)
    }
    if (variantName) group.variantNames.add(variantName)
    group.grams.set(foodId, (group.grams.get(foodId) ?? 0) + grams)
  }

  for (const entry of list.plans) {
    const plan = lookups.plans.get(entry.mealPlanId)
    if (!plan || plan.deletedAt) continue
    for (const meal of plan.meals) {
      for (const item of meal.items) {
        if (item.kind === 'variant' && item.variantId) {
          const variant = lookups.variants.get(item.variantId)
          if (!variant) continue
          const recipe = lookups.recipes.get(variant.recipeId)
          const factor = ((item.servings ?? 1) / Math.max(1, variant.servings)) * entry.days
          for (const ingredient of variant.ingredients) {
            addGrams(`recipe:${variant.recipeId}`, recipe?.name ?? i18n.t('fallback.deletedRecipe'), variant.name, ingredient.foodId, ingredient.grams * factor)
          }
        } else if (item.kind === 'food' && item.foodId) {
          addGrams(simpleGroupKey, i18n.t('fallback.simpleFoods'), null, item.foodId, (item.grams ?? 0) * entry.days)
        }
      }
    }
  }

  return [...groups.entries()]
    .map(([key, group]) => ({
      key,
      title: group.title,
      subtitle: group.variantNames.size > 0 ? [...group.variantNames].join(', ') : null,
      items: [...group.grams.entries()]
        .map(([foodId, grams]) => {
          const food = lookups.foods.get(foodId)
          const portion = mainPortion(food)
          return {
            key: `${key}:${foodId}`,
            foodId,
            name: foodLabel(food) ?? i18n.t('fallback.deletedFood'),
            grams: Math.max(1, Math.round(grams)),
            // Nobody buys salt by the teaspoon.
            units: portion && !teaspoonGrams(food) ? portionLabel(portion, Math.ceil(grams / portion.grams), food?.category ?? '') : null,
          }
        })
        .sort((a, b) => a.name.localeCompare(b.name, locale())),
    }))
    .sort((a, b) => (a.key === simpleGroupKey ? 1 : b.key === simpleGroupKey ? -1 : a.title.localeCompare(b.title, locale())))
}
