import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { foodName, foodReason, foodSearchText, formatFoodName } from './food-name'

const blueberries = { name: 'Afine', nameEn: 'Blueberries', brand: null }
const telemea = { name: 'Telemea', nameEn: null, brand: 'Napolact' }

describe('foodName', () => {
  afterEach(() => i18n.changeLanguage('ro'))

  it('shows the Romanian name in Romanian', () => {
    expect(foodName(blueberries)).toBe('Afine')
  })

  it('shows the English name in English, and the Romanian one when there is no English name', async () => {
    await i18n.changeLanguage('en')
    expect(foodName(blueberries)).toBe('Blueberries')
    expect(foodName(telemea)).toBe('Telemea')
  })

  it('searches in both names and the brand', () => {
    expect(foodSearchText(blueberries)).toBe('Afine Blueberries')
    expect(foodSearchText(telemea)).toBe('Telemea Napolact')
  })

  it('shows the glycemic reason in the current language when there is one', async () => {
    const food = { gradesReason: 'Puțin zahăr.', gradesReasonEn: 'Little sugar.' }
    expect(foodReason(food)).toBe('Puțin zahăr.')
    await i18n.changeLanguage('en')
    expect(foodReason(food)).toBe('Little sugar.')
    expect(foodReason({ gradesReason: 'Puțin zahăr.', gradesReasonEn: null })).toBe('Puțin zahăr.')
  })
})

describe('formatFoodName', () => {
  it('has a capital only at the start', () => {
    expect(formatFoodName('IAURT Grecesc 2%')).toBe('Iaurt grecesc 2%')
    expect(formatFoodName('sunca DE pui')).toBe('Sunca de pui')
  })

  it('has no diacritics', () => {
    expect(formatFoodName('Șuncă în mațe, brânză și țelină')).toBe('Sunca in mate, branza si telina')
    expect(formatFoodName('Şuncă ţărănească')).toBe('Sunca taraneasca')
    expect(formatFoodName('Jalapeño')).toBe('Jalapeno')
  })

  it('drops extra spaces', () => {
    expect(formatFoodName('  orez   alb ')).toBe('Orez alb')
    expect(formatFoodName('')).toBe('')
  })
})
