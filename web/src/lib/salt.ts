import { parseNumber } from './decimal'

/** Salt is 40% sodium: 1 g of salt has 400 mg. */
const sodiumMgPerSaltG = 400

/** Both as typed in the form, so an empty or wrong text stays without a value. */
export function sodiumFromSalt(salt: string) {
  const grams = parseNumber(salt)
  return grams == null ? '' : String(Math.round(grams * sodiumMgPerSaltG * 10) / 10)
}

export function saltFromSodium(sodium: string) {
  const mg = parseNumber(sodium)
  return mg == null ? '' : String(Math.round((mg / sodiumMgPerSaltG) * 100) / 100)
}
