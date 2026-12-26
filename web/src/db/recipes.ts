import type { Recipe, RecipeVariant } from '@/api/types'
import { ingredientsOf } from '@/lib/recipe-ingredients'
import type { RecipeDraft } from '@/lib/recipes'
import { db } from './database'
import { deleteRow, newId, saveRow } from './mutations'

type Variant = Pick<RecipeVariant, 'id' | 'recipeId' | 'name' | 'servings' | 'ingredients'>
type FirstVariant = Omit<Variant, 'id' | 'recipeId'>
/** From the form of the recipe. One without an id is new. */
export type EditedVariant = FirstVariant & { id?: string; changed: boolean }

/** The amounts are in the variants, so a recipe with ingredients starts with one. */
export async function createRecipe(draft: RecipeDraft, first: FirstVariant, ownerId: string) {
  const id = newId()
  await saveRow('recipes', { id, ...draft, ...ingredientsOf([first]) }, ownerId)
  if (first.ingredients.length > 0) await saveRow('recipeVariants', { id: newId(), recipeId: id, ...first }, ownerId)
  return id
}

export async function saveRecipe(recipe: Recipe, draft: RecipeDraft, variants: EditedVariant[], ownerId: string) {
  await saveRow('recipes', { ...recipe, ...draft }, ownerId)
  for (const { id, changed, ...variant } of variants) {
    if (id ? changed : variant.ingredients.length > 0) await saveVariant({ id: id ?? newId(), recipeId: recipe.id, ...variant }, ownerId)
  }
}

export async function saveVariant(variant: Variant, ownerId: string) {
  await saveRow('recipeVariants', variant, ownerId)
  await updateIngredients(variant.recipeId, ownerId)
}

export async function deleteVariant({ id, recipeId }: Pick<Variant, 'id' | 'recipeId'>, ownerId: string) {
  await deleteRow('recipeVariants', id)
  await updateIngredients(recipeId, ownerId)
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
