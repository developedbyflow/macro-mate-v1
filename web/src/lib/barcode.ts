import type { Food } from '@/api/types'

const lengths = [8, 12, 13, 14]

/** People type the code with the spaces printed under the bars. */
export function cleanBarcode(text: string) {
  return text.replace(/\D/g, '').slice(0, 14)
}

/** The last digit is calculated from the others: from the right, they count 3, 1, 3, 1… */
function lastDigitFits(code: string) {
  const digits = [...code].map(Number)
  const last = digits.pop()
  const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === last
}

/** The short American code (UPC-E) leaves out zeros. Its last digit is the one of the full code. */
function fullUpc(code: string) {
  const [system, a, b, c, d, e, f, last] = code
  const middle = f <= '2' ? `${a}${b}${f}0000${c}${d}${e}` : f === '3' ? `${a}${b}${c}00000${d}${e}` : f === '4' ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${f}`
  return `${system}${middle}${last}`
}

export function barcodeProblem(code: string): 'length' | 'digit' | null {
  if (!code) return null
  if (!/^\d+$/.test(code) || !lengths.includes(code.length)) return 'length'
  const shortUpc = code.length === 8 && code[0] <= '1'
  return lastDigitFits(code) || (shortUpc && lastDigitFits(fullUpc(code))) ? null : 'digit'
}

export function foodWithBarcode(code: string, foods: Food[]) {
  return code ? foods.find((food) => food.barcode === code && !food.deletedAt) : undefined
}
