import { describe, expect, it, vi } from 'vitest'
import { draftCountry, draftFromFood, emptyDraft, foodFromDraft } from './food-draft'
import { food } from './test-data'

vi.mock('./countries', () => ({ countryOfTimeZone: () => 'GR' }))

describe('draftCountry', () => {
  it('guesses the country only for products', () => {
    expect(draftCountry({ ...emptyDraft(), name: 'Banană' })).toBe('')
    expect(draftCountry({ ...emptyDraft(), brand: 'Olympus' })).toBe('GR')
    expect(draftCountry({ ...emptyDraft(), barcode: '5941' })).toBe('GR')
  })

  it('keeps what the person chose, even no country', () => {
    expect(draftCountry({ ...emptyDraft(), brand: 'Olympus', country: 'RO' })).toBe('RO')
    expect(foodFromDraft({ ...emptyDraft(), brand: 'Olympus', country: '' }).country).toBeNull()
  })

  it('guesses nothing for a food already saved', () => {
    const saved = food({ name: 'Iaurt', brand: 'Olympus', category: 'dairy', kcal: 120 })
    expect(foodFromDraft(draftFromFood(saved)).country).toBeNull()
  })
})
