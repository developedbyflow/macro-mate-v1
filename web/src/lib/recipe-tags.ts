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

/** "vegetarian" is for the ones that can't be told more exactly. */
export const diets = ['vegetarian', 'ovo_lacto', 'lacto', 'ovo', 'vegan', 'pescatarian', 'carnivore'] as const
export type Diet = (typeof diets)[number]

export function isDiet(value: unknown): value is Diet {
  return (diets as readonly unknown[]).includes(value)
}

const meat: ReadonlySet<string> = new Set<CategoryCode>(['poultry', 'red_meat', 'cured_meats'])
const milk: ReadonlySet<string> = new Set<CategoryCode>(['dairy', 'cheese'])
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

/** The sweets with nothing hidden in them. Only at the start of the name: "Jeleuri fara zahar" is not sugar. */
const honey = /^(miere|honey)\b/
const sugar = /^(zahar|sugar(?!.?free)|brown sugar|eritritol|erythritol|xilitol|xylitol|stevia|sirop de (artar|agave)|(maple|agave) syrup)\b/

type Origin = 'meat' | 'fish' | 'egg' | 'milk' | 'plant' | 'honey' | 'sweet' | 'unknown'

function originOf(food: Food | undefined): Origin {
  if (!food) return 'unknown'
  if (meat.has(food.category)) return 'meat'
  if (food.category === 'fish_seafood') return 'fish'
  if (food.category === 'eggs') return 'egg'
  if (milk.has(food.category)) return 'milk'
  if (fromPlants.has(food.category)) return 'plant'
  // Chocolate and cakes can have milk and eggs or not.
  if (food.category === 'sweets') {
    const name = normalize(food.name)
    return honey.test(name) ? 'honey' : sugar.test(name) ? 'plant' : 'sweet'
  }
  if (food.category === 'oils_fats') {
    const name = normalize(`${food.name} ${food.nameEn ?? ''}`)
    return lard.test(name) ? 'meat' : butter.test(name) ? 'milk' : 'plant'
  }
  // A dish bought ready to eat can have anything in it.
  return 'unknown'
}

/** What the ingredients say: a diet, or why there is none. */
export function readDiet(foods: (Food | undefined)[]): Diet | 'empty' | 'unknown' | 'mixed' {
  const origins = new Set(foods.map(originOf))
  if (origins.size === 0) return 'empty'
  if (origins.has('unknown')) return 'unknown'
  if (origins.has('meat')) return origins.has('plant') || origins.has('sweet') || origins.has('honey') ? 'mixed' : 'carnivore'
  if (origins.has('fish')) return 'pescatarian'
  if (origins.has('egg') && origins.has('milk')) return 'ovo_lacto'
  if (origins.has('sweet')) return 'vegetarian'
  if (origins.has('egg')) return 'ovo'
  if (origins.has('milk')) return 'lacto'
  return origins.has('honey') ? 'vegetarian' : 'vegan'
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

const vegetarian: readonly Diet[] = ['vegetarian', 'ovo_lacto', 'lacto', 'ovo', 'vegan']
/** What else someone on a diet can eat, like the vegan recipes for a vegetarian. */
const alsoSuits: Record<Diet, readonly Diet[]> = {
  vegetarian,
  ovo_lacto: vegetarian,
  lacto: ['vegan'],
  ovo: ['vegan'],
  vegan: [],
  pescatarian: vegetarian,
  carnivore: [],
}

export function suitsDiet(diet: Diet | null, wanted: Diet) {
  return diet !== null && (diet === wanted || alsoSuits[wanted].includes(diet))
}

/** For the filter: the diets of these recipes, and "vegetarian" for all those without meat and fish. */
export function dietsToChoose(ofRecipes: (Diet | null)[]) {
  return diets.filter((diet) => ofRecipes.includes(diet) || (diet === 'vegetarian' && ofRecipes.some((d) => suitsDiet(d, 'vegetarian'))))
}
