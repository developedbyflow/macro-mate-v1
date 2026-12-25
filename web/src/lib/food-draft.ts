import { toast } from 'sonner'
import { api } from '@/api/client'
import type { Food } from '@/api/types'
import i18n from '@/i18n'
import { countryOfTimeZone } from './countries'
import { parseNumber } from './decimal'
import { formatFoodName } from './food-name'
import { hasState } from './food-state'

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
  unitWeightG: string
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
    unitWeightG: '',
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
    unitWeightG: food.unitWeightG ? String(food.unitWeightG) : '',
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

/** People who use the app in the other language see foods of the general base too, so those get both names. */
export async function translateDraft(draft: FoodDraft) {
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
    unitWeightG: parseNumber(draft.unitWeightG),
    glycemicGrade: draft.glycemicGrade,
    gradesReason: draft.gradesReason,
    gradesReasonEn: draft.gradesReasonEn,
    estimatedFields: draft.estimatedFields,
    source: draft.source,
    photoId: draft.photoId,
  }
}
