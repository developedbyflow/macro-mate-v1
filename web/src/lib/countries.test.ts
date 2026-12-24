import { describe, expect, it } from 'vitest'
import { countryOfTimeZone, countryOptions, matchesCountry } from './countries'

describe('countryOfTimeZone', () => {
  it('finds the country of a time zone', () => {
    expect(countryOfTimeZone('Europe/Bucharest')).toBe('RO')
    expect(countryOfTimeZone('Europe/Athens')).toBe('GR')
    expect(countryOfTimeZone('America/Chicago')).toBe('US')
  })

  it('says nothing when the time zone has no country', () => {
    expect(countryOfTimeZone('UTC')).toBe('')
  })
})

describe('countryOptions', () => {
  it('has every country once', () => {
    const codes = countryOptions().map((c) => c.code)
    expect(codes).toHaveLength(249)
    expect(new Set(codes).size).toBe(249)
  })
})

describe('matchesCountry', () => {
  it('keeps the foods of that country and those without one', () => {
    expect(matchesCountry({ country: 'RO' }, 'RO')).toBe(true)
    expect(matchesCountry({ country: null }, 'RO')).toBe(true)
    expect(matchesCountry({ country: 'GR' }, 'RO')).toBe(false)
    expect(matchesCountry({ country: 'GR' }, null)).toBe(true)
  })
})
