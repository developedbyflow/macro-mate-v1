import type { Food } from '@/api/types'
import { locale } from '@/i18n'

/** ISO 3166-1, the same codes the server accepts. */
const codes = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ ' +
  'DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ ' +
  'OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
  'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ')

export function countryName(code: string) {
  return new Intl.DisplayNames(locale(), { type: 'region' }).of(code) ?? code
}

export function countryOptions(list: string[] = codes) {
  const names = new Intl.DisplayNames(locale(), { type: 'region' })
  return list.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale()))
}

type LocaleInfo = Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] }

function timeZones(code: string) {
  const info = new Intl.Locale(`und-${code}`) as LocaleInfo
  return info.getTimeZones?.() ?? info.timeZones ?? []
}

/** Where the phone is, from its time zone: no permission and no internet needed. Empty when the browser can't tell. */
export function countryOfTimeZone(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return codes.find((code) => timeZones(code).includes(timeZone)) ?? ''
}

/** Foods without a country, like bananas, are the same everywhere, so they stay. */
export function matchesCountry(food: Pick<Food, 'country'>, country: string | null) {
  return !country || !food.country || food.country === country
}
