import type { Food, Recipe, RecipeTag, RecipeVariant } from '@/api/types'
import i18n from '@/i18n'
import { en } from '@/i18n/en'
import { ro } from '@/i18n/ro'
import type { CategoryCode } from './categories'
import { normalize } from './search'

/** The same for everyone, saved as codes. The server has them in RecipeTags.java, for the AI. */
export const meals = ['breakfast', 'lunch', 'dinner', 'snack'] as const

export const maxTags = 20
export const maxTagLength = 40

type MealTag = (typeof meals)[number]

export function isMeal(tag: string): tag is MealTag {
  return (meals as readonly string[]).includes(tag)
}

export function tagLabel(tag: string) {
  return isMeal(tag) ? i18n.t(`recipes.tags.meals.${tag}`) : tag
}

export function isSameTag(a: string, b: string) {
  return normalize(a) === normalize(b)
}

/** What to save for a typed tag: "Cina" is our dinner, and "Rapid" is the "rapid" the kitchen already has. */
export function tagFrom(text: string, ofKitchen: string[]) {
  if (!normalize(text)) return null
  const meal = meals.find((m) => isSameTag(ro.recipes.tags.meals[m], text) || isSameTag(en.recipes.tags.meals[m], text))
  return meal ?? ofKitchen.find((tag) => isSameTag(tag, text)) ?? text.trim().slice(0, maxTagLength).trim()
}

/** A recipe saved on the phone before the tags has none. The meals first, in the order of the day. */
export function tagsOf(recipe: Pick<Recipe, 'tags'>) {
  const rank = (tag: string) => (isMeal(tag) ? meals.indexOf(tag) : meals.length)
  return [...(recipe.tags ?? [])].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}

/** The kitchen's own tags, each once: from its list, and from recipes whose tag isn't in the list. */
export function tagsOfKitchen(list: Pick<RecipeTag, 'name'>[], recipes: Pick<Recipe, 'tags'>[]) {
  const all = [...list.map((tag) => tag.name), ...recipes.flatMap((r) => r.tags ?? []).filter((tag) => !isMeal(tag))]
  return [...new Map(all.reverse().map((tag) => [normalize(tag), tag])).values()].sort((a, b) => a.localeCompare(b))
}

/** {@code to} instead of {@code from}, or nothing instead of it when {@code to} is left out. */
export function replaceTag(tags: string[], from: string, to?: string) {
  return [...new Set(tags.flatMap((tag) => (!isSameTag(tag, from) ? [tag] : to ? [to] : [])))]
}

export const diets = ['vegetarian', 'vegan', 'carnivore'] as const
export type Diet = (typeof diets)[number]

export function isDiet(value: unknown): value is Diet {
  return (diets as readonly unknown[]).includes(value)
}

const meat: ReadonlySet<string> = new Set<CategoryCode>(['poultry', 'red_meat', 'cured_meats', 'fish_seafood'])
const fromAnimals: ReadonlySet<string> = new Set<CategoryCode>(['eggs', 'dairy', 'cheese'])
const fromPlants: ReadonlySet<string> = new Set<CategoryCode>([
  'vegetables',
  'starchy_vegetables',
  'fruits',
  'berries',
  'grains_pasta',
  'bread_bakery',
  'legumes',
  'nuts_seeds',
  'sauces_condiments',
  'drinks',
])

/** Oils and butter share a category, so only the name tells them apart. */
const lard = /\b(untura|osanza|seu|slanina|lard|tallow)\b/
const butter = /\b(unt|butter|ghee)\b/

type Origin = 'meat' | 'animal' | 'plant' | 'sweet' | 'unknown'

function originOf(food: Food | undefined): Origin {
  if (!food) return 'unknown'
  if (meat.has(food.category)) return 'meat'
  if (fromAnimals.has(food.category)) return 'animal'
  if (fromPlants.has(food.category)) return 'plant'
  // Honey and milk chocolate are here too, so a sweet is never surely vegan.
  if (food.category === 'sweets') return 'sweet'
  if (food.category === 'oils_fats') {
    const name = normalize(`${food.name} ${food.nameEn ?? ''}`)
    return lard.test(name) ? 'meat' : butter.test(name) ? 'animal' : 'plant'
  }
  // A dish bought ready to eat can have anything in it.
  return 'unknown'
}

/** What the ingredients say: a diet, or why there is none. */
export function readDiet(foods: (Food | undefined)[]): Diet | 'empty' | 'unknown' | 'mixed' {
  const origins = new Set(foods.map(originOf))
  if (origins.size === 0) return 'empty'
  if (origins.has('unknown')) return 'unknown'
  if (origins.has('meat')) return origins.has('plant') || origins.has('sweet') ? 'mixed' : 'carnivore'
  return origins.has('animal') || origins.has('sweet') ? 'vegetarian' : 'vegan'
}

function dietOfFoods(foods: (Food | undefined)[]): Diet | null {
  const read = readDiet(foods)
  return isDiet(read) ? read : null
}

/** What someone chose, or else what the ingredients of the recipe and of all its variants say. */
export function dietOf(recipe: Pick<Recipe, 'diet' | 'ingredientFoodIds'>, variants: Pick<RecipeVariant, 'ingredients'>[], foods: ReadonlyMap<string, Food>): Diet | null {
  if (recipe.diet && recipe.diet !== 'auto') return isDiet(recipe.diet) ? recipe.diet : null
  const ids = new Set([...recipe.ingredientFoodIds, ...variants.flatMap((v) => v.ingredients.map((i) => i.foodId))])
  return dietOfFoods([...ids].map((id) => foods.get(id)))
}

/** Whoever looks for vegetarian recipes can eat the vegan ones too. */
export function suitsDiet(diet: Diet | null, wanted: Diet) {
  return diet === wanted || (wanted === 'vegetarian' && diet === 'vegan')
}
