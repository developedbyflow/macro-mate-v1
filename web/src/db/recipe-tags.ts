import { isSameTag, replaceTag } from '@/lib/recipe-tags'
import { db } from './database'
import { deleteRow, newId, saveRow } from './mutations'

async function rowsOf(name: string) {
  return db.recipeTags.filter((tag) => tag.deletedAt == null && isSameTag(tag.name, name)).toArray()
}

async function changeInRecipes(from: string, to: string | undefined, ownerId: string) {
  const recipes = await db.recipes.filter((r) => r.deletedAt == null && !!r.tags?.some((tag) => isSameTag(tag, from))).toArray()
  for (const recipe of recipes) await saveRow('recipes', { ...recipe, tags: replaceTag(recipe.tags ?? [], from, to) }, ownerId)
}

export async function addRecipeTag(name: string, ownerId: string) {
  if ((await rowsOf(name)).length === 0) await saveRow('recipeTags', { id: newId(), name }, ownerId)
}

/** In the list and on every recipe that has it. */
export async function renameRecipeTag(from: string, to: string, ownerId: string) {
  // Two phones without internet can each add the same tag.
  const [first, ...same] = await rowsOf(from)
  await saveRow('recipeTags', { ...first, id: first?.id ?? newId(), name: to }, ownerId)
  for (const tag of same) await deleteRow('recipeTags', tag.id)
  await changeInRecipes(from, to, ownerId)
}

export async function deleteRecipeTag(name: string, ownerId: string) {
  for (const tag of await rowsOf(name)) await deleteRow('recipeTags', tag.id)
  await changeInRecipes(name, undefined, ownerId)
}
