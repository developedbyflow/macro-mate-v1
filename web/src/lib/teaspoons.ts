import type { Food } from '@/api/types'
import i18n from '@/i18n'
import { grams as formatGrams } from './format'
import { portionsOf } from './portions'
import { normalize } from './search'

const names: ReadonlySet<string> = new Set(['lingurita', 'teaspoon', 'tsp'])

/** The ones a measuring spoon has, and what cooks say. From 1 up it goes by halves. */
const fractions: [number, string][] = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [3 / 4, '¾'],
  [1, '1'],
]
const least = fractions[0][0]

/** How much a teaspoon of it weighs. Null for what goes on the scale: only spices with a "lingurita" portion are in teaspoons. */
export function teaspoonGrams(food: Food | null | undefined): number | null {
  if (food?.category !== 'sauces_condiments') return null
  return portionsOf(food).find((p) => [p.name, p.nameEn].some((name) => name && names.has(normalize(name))))?.grams ?? null
}

/** The closest amount someone can measure. */
export function nearestTeaspoons(count: number) {
  if (count >= 1) return Math.round(count * 2) / 2
  return fractions.reduce((best, [value]) => (Math.abs(value - count) < Math.abs(best - count) ? value : best), least)
}

/** The next amount up or down. */
export function stepTeaspoons(count: number, up: boolean) {
  const now = nearestTeaspoons(count)
  if (up ? now >= 1 : now > 1) return now + (up ? 0.5 : -0.5)
  const at = fractions.findIndex(([value]) => value === now)
  return fractions[Math.max(0, at + (up ? 1 : -1))][0]
}

export function gramsOfTeaspoons(count: number, spoon: number) {
  return Math.max(0.1, Math.round(count * spoon * 10) / 10)
}

export function teaspoonsLabel(count: number) {
  const near = nearestTeaspoons(count)
  const text = fractions.find(([value]) => value === near)?.[1] ?? `${Math.floor(near)}${near % 1 ? '½' : ''}`
  return `${text} ${i18n.t(near > 1 ? 'units.teaspoons' : 'units.teaspoon')}`
}

/** "½ linguriță" for a spice, grams for the rest. */
export function measureLabel(food: Food | null | undefined, grams: number) {
  const spoon = teaspoonGrams(food)
  return spoon ? teaspoonsLabel(grams / spoon) : formatGrams(grams)
}

/** Also with the grams, for a spice: "½ linguriță · 1 g". */
export function amountLabel(food: Food | null | undefined, grams: number) {
  return teaspoonGrams(food) ? `${measureLabel(food, grams)} · ${formatGrams(grams)}` : formatGrams(grams)
}
