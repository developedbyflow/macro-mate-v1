import type { Recipe, RecipeVariant } from '@/api/types'
import { ingredientsOf } from '@/lib/recipe-ingredients'
import type { RecipeDraft } from '@/lib/recipes'
import { db } from './database'
import { deleteRow, newId, saveRow } from './mutations'

type NewVariant = Pick<RecipeVariant, 'name' | 'servings' | 'ingredients'>
/** From the form of the recipe. */
export type EditedVariant = NewVariant & { id: string; isNew: boolean; changed: boolean }
export type EditedVariants = {
  variants: EditedVariant[]
  removedIds: string[]
  /** The one seen when it was saved. */
  shownId: string
}

/** The amounts are in the variants, so one without ingredients isn't kept. */
export async function createRecipe(draft: RecipeDraft, variants: (NewVariant & { id?: string })[], ownerId: string) {
  const recipeId = newId()
  const written = variants.filter((v) => v.ingredients.length > 0)
  await saveRow('recipes', { id: recipeId, ...draft, ...ingredientsOf(written) }, ownerId)
  for (const { id, name, servings, ingredients } of written) await saveRow('recipeVariants', { id: id ?? newId(), recipeId, name, servings, ingredients }, ownerId)
  return recipeId
}

export async function saveRecipe(recipe: Recipe, draft: RecipeDraft, { variants, removedIds }: EditedVariants, ownerId: string) {
  await saveRow('recipes', { ...recipe, ...draft }, ownerId)
  for (const { id, isNew, changed, name, servings, ingredients } of variants) {
    if (isNew ? ingredients.length > 0 : changed) await saveRow('recipeVariants', { id, recipeId: recipe.id, name, servings, ingredients }, ownerId)
  }
  for (const id of removedIds) await deleteRow('recipeVariants', id)
  await updateIngredients(recipe.id, ownerId)
}

/** The recipe lists what its variants have. Without variants it keeps its list, to start a new one from. */
async function updateIngredients(recipeId: string, ownerId: string) {
  const recipe: Recipe | undefined = await db.recipes.get(recipeId)
  const variants = (await db.recipeVariants.where('recipeId').equals(recipeId).toArray()).filter((v) => v.deletedAt == null)
  if (!recipe || recipe.deletedAt != null || variants.length === 0) return
  const next = ingredientsOf(variants)
  const same = JSON.stringify([next.ingredientFoodIds, next.seasonings]) === JSON.stringify([recipe.ingredientFoodIds, recipe.seasonings])
  if (!same) await saveRow('recipes', { ...recipe, ...next }, ownerId)
}
