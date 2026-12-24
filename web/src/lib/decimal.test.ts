import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@/i18n'
import { decimalText, parseNumber } from './decimal'

describe('decimalText', () => {
  afterEach(() => setLanguage('ro'))

  it('turns the point into a comma, also while typing', () => {
    expect(decimalText('23.')).toBe('23,')
    expect(decimalText('23.2')).toBe('23,2')
    expect(decimalText('23,2')).toBe('23,2')
  })

  it('keeps one comma and no letters', () => {
    expect(decimalText('2,3.4')).toBe('2,34')
    expect(decimalText('12 g')).toBe('12')
    expect(decimalText('')).toBe('')
  })

  it('uses the point in English', async () => {
    await setLanguage('en')
    expect(decimalText('23,2')).toBe('23.2')
  })

  it('is read back as the same number', () => {
    expect(parseNumber(decimalText('23.2'))).toBe(23.2)
  })
})
