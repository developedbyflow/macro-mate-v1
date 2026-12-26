import type { Food, Recipe, RecipeVariant } from '@/api/types'
import i18n from '@/i18n'
import { en } from '@/i18n/en'
import { ro } from '@/i18n/ro'
import type { CategoryCode } from './categories'
import { normalize } from './search'

/** The tags the app offers. The server has the same codes in RecipeTags.java, for the AI. */
export const tagGroups = {
  meal: ['breakfast', 'lunch', 'dinner', 'snack'],
  cuisine: ['mediterranean', 'romanian', 'italian', 'asian', 'mexican', 'international'],
  other: ['quick', 'to_go', 'dessert'],
} as const

export type TagGroup = keyof typeof tagGroups

export const maxTags = 20
export const maxTagLength = 40

type TagCode = (typeof tagGroups)[TagGroup][number]

const tagCodes: readonly TagCode[] = Object.values(tagGroups).flat()

function isTagCode(tag: string): tag is TagCode {
  return (tagCodes as readonly string[]).includes(tag)
}

export function tagLabel(tag: string) {
  return isTagCode(tag) ? i18n.t(`recipes.tags.names.${tag}`) : tag
}

export function groupOf(tag: string): TagGroup {
  if ((tagGroups.meal as readonly string[]).includes(tag)) return 'meal'
  if ((tagGroups.cuisine as readonly string[]).includes(tag)) return 'cuisine'
  return 'other'
}

/** What to save for a typed tag: "Cina" is our dinner, and "fara lactoza" is the "Fără lactoză" you already have. */
export function tagFrom(text: string, own: string[]) {
  const typed = normalize(text)
  if (!typed) return null
  const code = tagCodes.find((c) => normalize(ro.recipes.tags.names[c]) === typed || normalize(en.recipes.tags.names[c]) === typed)
  return code ?? own.find((tag) => normalize(tag) === typed) ?? text.trim().slice(0, maxTagLength).trim()
}

/** A recipe saved on the phone before the tags has none. In the order the app shows them, your own last. */
export function tagsOf(recipe: Pick<Recipe, 'tags'>) {
  const rank = (tag: string) => (isTagCode(tag) ? tagCodes.indexOf(tag) : tagCodes.length)
  return [...(recipe.tags ?? [])].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}

/** The tags people wrote themselves, each once. */
export function ownTags(recipes: Pick<Recipe, 'tags'>[]) {
  return [...new Set(recipes.flatMap((r) => r.tags ?? []))].filter((tag) => !isTagCode(tag)).sort((a, b) => a.localeCompare(b))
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

/** What the ingredients say. Null when they fit no diet, or when one of them can't be judged. */
export function dietOfFoods(foods: (Food | undefined)[]): Diet | null {
  const origins = new Set(foods.map(originOf))
  if (origins.size === 0 || origins.has('unknown')) return null
  if (origins.has('meat')) return origins.has('plant') || origins.has('sweet') ? null : 'carnivore'
  return origins.has('animal') || origins.has('sweet') ? 'vegetarian' : 'vegan'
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
