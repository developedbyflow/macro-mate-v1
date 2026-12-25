import { parseNumber } from './decimal'

/** Salt is 40% sodium: 1 g of salt has 400 mg. */
const sodiumMgPerSaltG = 400

/** Both as typed in the form, so an empty or wrong text stays without a value. */
export function sodiumFromSalt(salt: string) {
  const typed = parseNumber(salt)
  if (typed == null) return ''
  const grams = isSaltInMg(salt) ? typed / 1000 : typed
  return String(Math.round(grams * sodiumMgPerSaltG * 10) / 10)
}

/** Some labels give salt in milligrams. 100 g of food can't have more than 100 g of salt, so a larger number is one of those. */
export function isSaltInMg(salt: string) {
  return (parseNumber(salt) ?? 0) > 100
}

export function saltFromSodium(sodium: string) {
  const mg = parseNumber(sodium)
  return mg == null ? '' : String(Math.round((mg / sodiumMgPerSaltG) * 100) / 100)
}
