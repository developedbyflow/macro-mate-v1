import type { Food } from '@/api/types'
import { currentLanguage, type Language } from '@/i18n'

type Named = Pick<Food, 'name' | 'nameEn'>

export function foodName(food: Named): string
export function foodName(food: Named | null | undefined): string | undefined
export function foodName(food: Named | null | undefined) {
  if (!food) return undefined
  return currentLanguage() === 'en' && food.nameEn ? food.nameEn : food.name
}

/** Every food is written the same way: "IAURT Grecesc" becomes "Iaurt grecesc". */
export function formatFoodName(text: string) {
  const name = text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ro')
  return name.charAt(0).toLocaleUpperCase('ro') + name.slice(1)
}

export function foodReason(food: Pick<Food, 'gradesReason' | 'gradesReasonEn'>) {
  return currentLanguage() === 'en' && food.gradesReasonEn ? food.gradesReasonEn : food.gradesReason
}

export function foodSearchText(food: Named & Pick<Food, 'brand'>) {
  return [food.name, food.nameEn, food.brand].filter(Boolean).join(' ')
}

/** Where the name in each language is kept. */
export const nameFields = { ro: 'name', en: 'nameEn' } as const satisfies Record<Language, keyof Food>

export function primaryNameField() {
  return nameFields[currentLanguage()]
}
