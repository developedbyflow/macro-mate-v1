import type { Food, Portion } from '@/api/types'
import { currentLanguage } from '@/i18n'
import { nameFields } from './food-name'
import { num, units } from './format'
import { normalize } from './search'

/** As the server checks them. */
export const maxPortions = 20
export const maxPortionName = 40
export const maxPortionGrams = 5000

/** A food the phone saved before the portions existed has none until the next sync. */
export function portionsOf(food: Food | null | undefined) {
  return food?.portions ?? []
}

/** Fills in the grams when a food is added and counts the pieces on the shopping list. */
export function mainPortion(food: Food | null | undefined): Portion | undefined {
  return portionsOf(food)[0]
}

/** Empty for a portion without a name, which is one piece. */
export function portionName(portion: Portion) {
  return (currentLanguage() === 'en' ? portion.nameEn || portion.name : portion.name || portion.nameEn) || ''
}

/** "2 buc", or "2 × cana mare": a name someone wrote has no plural we know. */
export function portionLabel(portion: Portion, count: number, category: string) {
  const name = portionName(portion)
  if (!name) return units(count, category)
  return count === 1 ? name : `${num(count)} × ${name}`
}

/** Written like the names of the foods, but all in small letters: "Cană  Mare" becomes "cana mare". */
export function formatPortionName(text: string) {
  return normalize(text).replace(/\s+/g, ' ')
}

/** Adding a name that is already there changes its weight. */
export function withPortion(portions: Portion[], text: string, grams: number): Portion[] {
  const name = formatPortionName(text)
  const same = portions.findIndex((p) => portionName(p) === name)
  if (same >= 0) return portions.map((p, i) => (i === same ? { ...p, grams } : p))
  return [...portions, { name: null, nameEn: null, ...(name && { [nameFields[currentLanguage()]]: name }), grams }]
}
