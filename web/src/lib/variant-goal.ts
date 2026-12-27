import type { RecipeVariant, VariantIngredient } from '@/api/types'
import { variantTotals, type FoodsById } from './nutrition'
import { normalize } from './search'

/** What the name of a variant asks for: "Low carb 600 kcal" is a theme and a number of calories. */
export type VariantGoal = { kcal: number | null; themed: boolean }

const withUnit = /(?<![\d,])(\d{2,4})\s*(?:de\s+)?(?:kcal|cal|calorii|calories)\b/
/** "Varianta 600", but not "200 g" or "200g". */
const alone = /(?<![\d,])\b(\d{3,4})\b(?!\s*g\b)/
const saysNothing = /\b(varianta|variant|versiunea|versiune|version|portie|serving|de|cu|la|pe|of|with|per|about|circa|aprox|mica|mare|small|large)\b/g

export function goalOf(name: string): VariantGoal {
  // "1.200" is a thousand and two hundred.
  const text = normalize(name).replace(/(\d)\.(?=\d{3}\b)/g, '$1')
  const found = withUnit.exec(text) ?? alone.exec(text)
  const kcal = found ? Number(found[1]) : null
  const known = kcal !== null && kcal >= 10 && kcal <= 3000
  const rest = (known ? text.replace(found![0], ' ') : text).replace(saysNothing, ' ')
  return { kcal: known ? kcal : null, themed: /\p{L}/u.test(rest) }
}

/** Whole grams rarely add up to the exact number. */
export function isOff(kcal: number, wanted: number) {
  return Math.abs(kcal - wanted) > Math.max(5, wanted / 100)
}

type Draft = Pick<RecipeVariant, 'servings' | 'ingredients'>
export type GramsChange = { foodId: string; from: number; to: number }

/** The two lists have the same ingredients, in the same order. */
export function gramsChanges(from: VariantIngredient[], to: VariantIngredient[]): GramsChange[] {
  return from.flatMap(({ foodId, grams }, i) => (Math.round(grams * 10) === Math.round(to[i].grams * 10) ? [] : [{ foodId, from: grams, to: to[i].grams }]))
}

export function perServing(draft: Draft, foods: FoodsById) {
  return variantTotals(draft as RecipeVariant, foods).perServing
}
