import type { Food } from '@/api/types'
import { normalize, withinOneEdit } from './search'

type Named = { name: string; nameEn?: string | null; brand?: string | null }

const maxShown = 3
const minLikeness = 0.7
const smallWords = new Set(['de', 'cu', 'la', 'din', 'si', 'in', 'fara', 'with', 'of', 'and', 'the', 'from'])

const isNumber = (word: string) => /^\d+$/.test(word)

function words(...texts: (string | null | undefined)[]) {
  const all = normalize(texts.filter(Boolean).join(' ')).split(/[^a-z0-9]+/)
  return [...new Set(all.filter((word) => word && !smallWords.has(word)))]
}

function sameWord(a: string, b: string) {
  return a === b || (!isNumber(a) && !isNumber(b) && a.length >= 4 && b.length >= 4 && withinOneEdit(a, b))
}

/** "Iaurt 2%" and "Iaurt 10%" are different foods, however alike the names are. */
function numbersDiffer(a: string[], b: string[]) {
  const mine = a.filter(isNumber)
  const theirs = b.filter(isNumber)
  return mine.length > 0 && theirs.length > 0 && !mine.some((n) => theirs.includes(n))
}

function brandsDiffer(a: Named, b: Named) {
  const mine = words(a.brand)
  const theirs = words(b.brand)
  return mine.length > 0 && theirs.length > 0 && !mine.some((word) => theirs.some((other) => sameWord(word, other)))
}

/** From 0 to 1: how many of the words the two have in common. */
function wordLikeness(a: string[], b: string[]) {
  if (a.length === 0 || b.length === 0 || numbersDiffer(a, b)) return 0
  const common = a.filter((word) => b.some((other) => sameWord(word, other))).length
  return (2 * common) / (a.length + b.length)
}

function likeness(a: Named, b: Named) {
  if (brandsDiffer(a, b)) return 0
  const inEnglish = a.nameEn?.trim() && b.nameEn?.trim() ? wordLikeness(words(a.nameEn, a.brand), words(b.nameEn, b.brand)) : 0
  const inRomanian = a.name.trim() ? wordLikeness(words(a.name, a.brand), words(b.name, b.brand)) : 0
  return Math.max(inEnglish, inRomanian)
}

/** Foods that may be the same as this one under a slightly different name, the closest first. */
export function similarFoods(food: Named, foods: Food[]) {
  return foods
    .map((other) => ({ other, score: likeness(food, other) }))
    .filter((x) => x.score >= minLikeness)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxShown)
    .map((x) => x.other)
}
