import { currentLanguage } from '@/i18n'

/** A number as people type it: digits and one comma, or one point in English. The other sign turns into the right one. */
export function decimalText(text: string) {
  const [whole, ...rest] = text.replace(/[^\d.,]/g, '').split(/[.,]/)
  return rest.length === 0 ? whole : whole + (currentLanguage() === 'ro' ? ',' : '.') + rest.join('')
}

export function parseNumber(text: string) {
  const value = Number.parseFloat(text.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}
