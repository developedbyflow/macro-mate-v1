import { toast } from 'sonner'
import { api } from '@/api/client'
import type { Food, Portion } from '@/api/types'
import i18n from '@/i18n'
import { countryOfTimeZone } from './countries'
import { parseNumber } from './decimal'
import { formatFoodName } from './food-name'
import { hasState } from './food-state'
import { formatPortionName, maxPortionGrams, portionsOf } from './portions'

const nutrientLabels = { kcal: 'kcal', proteinG: 'protein', carbsG: 'carbs', fatG: 'fat', fiberG: 'fiber', sodiumMg: 'sodium' } as const

function field<K extends keyof typeof nutrientLabels, U extends string>(key: K, unit: U) {
  return {
    key,
    unit,
    get label() {
      return i18n.t(`nutrients.${nutrientLabels[key]}`)
    },
  }
}

export const nutrientFields = [
  field('kcal', 'kcal'),
  field('proteinG', 'g'),
  field('carbsG', 'g'),
  field('fatG', 'g'),
  field('fiberG', 'g'),
  field('sodiumMg', 'mg'),
] as const

export type NutrientKey = (typeof nutrientFields)[number]['key']

/** The most 100 g of food can have. The server refuses more than this. */
const highestValues: Record<NutrientKey, number> = { kcal: 900, proteinG: 100, carbsG: 100, fatG: 100, fiberG: 100, sodiumMg: 40_000 }

export function impossibleValues(values: Record<NutrientKey, number | null>) {
  return nutrientFields.filter((f) => (values[f.key] ?? 0) > highestValues[f.key]).map((f) => ({ label: f.label, unit: f.unit, highest: highestValues[f.key] }))
}

/** As typed, before it becomes a portion. */
export type NewPortion = { name: string; grams: string }

export type FoodDraft = {
  name: string
  nameEn: string
  brand: string
  description: string
  barcode: string
  /** Null until someone chooses. Until then a food with a name gets the country the phone is in. */
  country: string | null
  category: string
  /** Counts only for the categories with a state. */
  cooked: boolean
  values: Record<NutrientKey, string>
  portions: Portion[]
  newPortion: NewPortion
  glycemicGrade: string | null
  gradesReason: string | null
  gradesReasonEn: string | null
  estimatedFields: string[]
  source: string
  photoId: string | null
}

export function emptyDraft(): FoodDraft {
  return {
    name: '',
    nameEn: '',
    brand: '',
    description: '',
    barcode: '',
    country: null,
    category: '',
    cooked: false,
    values: { kcal: '', proteinG: '', carbsG: '', fatG: '', fiberG: '', sodiumMg: '' },
    portions: [],
    newPortion: { name: '', grams: '' },
    glycemicGrade: null,
    gradesReason: null,
    gradesReasonEn: null,
    estimatedFields: [],
    source: 'manual',
    photoId: null,
  }
}

export function draftFromFood(food: Food): FoodDraft {
  return {
    name: food.name,
    nameEn: food.nameEn ?? '',
    brand: food.brand ?? '',
    description: food.description ?? '',
    barcode: food.barcode ?? '',
    country: food.country ?? '',
    category: food.category,
    cooked: food.cooked ?? false,
    values: Object.fromEntries(nutrientFields.map((f) => [f.key, String(food[f.key])])) as Record<NutrientKey, string>,
    portions: portionsOf(food),
    newPortion: { name: '', grams: '' },
    glycemicGrade: food.glycemicGrade,
    gradesReason: food.gradesReason,
    gradesReasonEn: food.gradesReasonEn,
    estimatedFields: food.estimatedFields,
    source: food.source,
    photoId: food.photoId,
  }
}

const sameEverywhere = new Set(['vegetables', 'starchy_vegetables', 'fruits', 'berries', 'eggs'])

/** Bananas are the same in every country, unless they come with a brand or a barcode. */
export function isSameEverywhere(draft: FoodDraft) {
  return sameEverywhere.has(draft.category) && !draft.brand.trim() && !draft.barcode
}

export function draftCountry(draft: FoodDraft) {
  if (draft.country != null) return draft.country
  const started = [draft.name, draft.nameEn, draft.brand, draft.barcode].some((text) => text.trim())
  return started && !isSameEverywhere(draft) ? countryOfTimeZone() : ''
}

export function draftValues(draft: FoodDraft) {
  return Object.fromEntries(nutrientFields.map((f) => [f.key, parseNumber(draft.values[f.key])])) as Record<NutrientKey, number | null>
}

export async function enrichDraft(draft: FoodDraft, labelImageDataUrl?: string): Promise<FoodDraft> {
  const values = draftValues(draft)
  const result = await api.enrichFood({
    name: draft.name.trim() || null,
    nameEn: draft.nameEn.trim() || null,
    brand: draft.brand.trim() || null,
    description: draft.description.trim() || null,
    cooked: hasState(draft.category) ? draft.cooked : null,
    values,
    labelImageDataUrl: labelImageDataUrl ?? null,
  })
  return {
    ...draft,
    name: formatFoodName(draft.name.trim() || result.name),
    nameEn: formatFoodName(draft.nameEn.trim() || result.nameEn),
    category: draft.category || result.category,
    cooked: draft.category ? draft.cooked : result.cooked,
    values: Object.fromEntries(nutrientFields.map((f) => [f.key, String(result[f.key])])) as Record<NutrientKey, string>,
    glycemicGrade: result.glycemicGrade,
    gradesReason: result.reason,
    gradesReasonEn: result.reasonEn || null,
    estimatedFields: [...new Set([...draft.estimatedFields.filter((k) => values[k as NutrientKey] != null), ...result.estimatedFields])],
    source: labelImageDataUrl ? 'label_photo' : draft.source,
  }
}

/** Null when the grams are missing or make no sense. */
export function newPortionGrams({ grams }: NewPortion) {
  const value = parseNumber(grams)
  return value != null && value >= 0.1 && value <= maxPortionGrams ? value : null
}

/** People who use the app in the other language see foods of the general base too, so those get their names in both. */
export async function translateDraft(draft: FoodDraft): Promise<FoodDraft> {
  const [named, portions] = await Promise.all([translateName(draft), translatePortions(draft)])
  return { ...named, portions }
}

async function translatePortions({ name, nameEn, portions }: FoodDraft) {
  const missing = portions.filter((p) => !p.name !== !p.nameEn)
  if (missing.length === 0) return portions
  try {
    const answer = await api.translatePortions({ food: name.trim() || nameEn.trim(), portions: missing.map((p) => ({ name: p.name, nameEn: p.nameEn })) })
    return portions.map((p) => {
      const names = answer.portions[missing.indexOf(p)]
      return names ? { ...p, name: formatPortionName(names.name ?? ''), nameEn: formatPortionName(names.nameEn ?? '') } : p
    })
  } catch {
    toast(i18n.t('foods.new.portionsNotTranslated'))
    return portions
  }
}

async function translateName(draft: FoodDraft) {
  const { name, nameEn } = draft
  if (name.trim() && nameEn.trim()) return draft
  try {
    const names = await api.translateFoodName({ name, nameEn })
    const translated = { ...draft, name: formatFoodName(names.name ?? name), nameEn: formatFoodName(names.nameEn ?? nameEn) }
    toast(i18n.t('foods.new.translated', { name: name.trim() ? translated.nameEn : translated.name }))
    return translated
  } catch {
    toast(i18n.t('foods.new.notTranslated'))
    return draft
  }
}

export function foodFromDraft(draft: FoodDraft) {
  const values = draftValues(draft)
  return {
    name: formatFoodName(draft.name.trim() || draft.nameEn),
    nameEn: formatFoodName(draft.nameEn) || null,
    brand: draft.brand.trim() || null,
    description: draft.description.trim() || null,
    barcode: draft.barcode.trim() || null,
    country: draftCountry(draft) || null,
    category: draft.category,
    cooked: hasState(draft.category) && draft.cooked,
    kcal: values.kcal ?? 0,
    proteinG: values.proteinG ?? 0,
    carbsG: values.carbsG ?? 0,
    fatG: values.fatG ?? 0,
    fiberG: values.fiberG ?? 0,
    sodiumMg: values.sodiumMg ?? 0,
    portions: draft.portions,
    glycemicGrade: draft.glycemicGrade,
    gradesReason: draft.gradesReason,
    gradesReasonEn: draft.gradesReasonEn,
    estimatedFields: draft.estimatedFields,
    source: draft.source,
    photoId: draft.photoId,
  }
}
