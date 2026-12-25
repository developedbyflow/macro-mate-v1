import { describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { draftCountry, draftFromFood, emptyDraft, enrichDraft, foodFromDraft, impossibleValues, translateDraft } from './food-draft'
import { food } from './test-data'

vi.mock('./countries', () => ({ countryOfTimeZone: () => 'GR' }))

describe('draftCountry', () => {
  it('guesses the country once the food has a name', () => {
    expect(draftCountry(emptyDraft())).toBe('')
    expect(draftCountry({ ...emptyDraft(), name: 'Shaorma' })).toBe('GR')
    expect(draftCountry({ ...emptyDraft(), nameEn: 'Shawarma', category: 'ready_meals' })).toBe('GR')
    expect(draftCountry({ ...emptyDraft(), barcode: '5941' })).toBe('GR')
  })

  it('leaves out what is the same everywhere, unless it has a brand or a barcode', () => {
    const beans = { ...emptyDraft(), name: 'Fasole verde', category: 'vegetables' }
    expect(draftCountry(beans)).toBe('')
    expect(draftCountry({ ...beans, brand: 'Carrefour' })).toBe('GR')
    expect(draftCountry({ ...beans, barcode: '5941' })).toBe('GR')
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

describe('the state in the draft', () => {
  it('is saved only for the categories that have one', () => {
    const cooked = { ...emptyDraft(), name: 'Năut', cooked: true }
    expect(foodFromDraft({ ...cooked, category: 'legumes' }).cooked).toBe(true)
    expect(foodFromDraft({ ...cooked, category: 'fruits' }).cooked).toBe(false)
  })
})

describe('enrichDraft', () => {
  it('keeps the estimates marked when the AI is asked again', async () => {
    const answer = { name: 'Shaorma', nameEn: 'Shawarma', kcal: 220, proteinG: 12, carbsG: 20, fatG: 10, fiberG: 2, sodiumMg: 600, category: 'ready_meals', cooked: false, glycemicGrade: 'B', reason: '', reasonEn: '' }
    const ask = vi.spyOn(api, 'enrichFood')
    ask.mockResolvedValueOnce({ ...answer, estimatedFields: ['fiberG', 'sodiumMg'] })
    const filled = await enrichDraft({ ...emptyDraft(), name: 'Shaorma' })
    ask.mockResolvedValueOnce({ ...answer, estimatedFields: [] })
    expect((await enrichDraft(filled)).estimatedFields).toEqual(['fiberG', 'sodiumMg'])
  })
})

describe('translateDraft', () => {
  const ask = vi.spyOn(api, 'translateFoodName')

  it('asks only for a missing name', async () => {
    const both = { ...emptyDraft(), name: 'Afine', nameEn: 'Blueberries' }
    expect(await translateDraft(both)).toEqual(both)
    expect(ask).not.toHaveBeenCalled()

    ask.mockResolvedValueOnce({ name: 'Iaurt grecesc', nameEn: 'Greek yogurt' })
    expect(await translateDraft({ ...emptyDraft(), nameEn: 'Greek yogurt' })).toMatchObject({ name: 'Iaurt grecesc', nameEn: 'Greek yogurt' })
  })

  it('keeps the food as written when the translation fails', async () => {
    ask.mockRejectedValueOnce(new Error('offline'))
    const draft = { ...emptyDraft(), name: 'Afine' }
    expect(await translateDraft(draft)).toEqual(draft)
  })

  it('asks for all the missing portion names at once', async () => {
    const askPortions = vi.spyOn(api, 'translatePortions')
    const piece = { name: null, nameEn: null, grams: 5 }
    const cup = { name: 'cana', nameEn: 'cup', grams: 200 }
    const handful = { name: 'pumn', nameEn: null, grams: 40 }
    const rice = { ...emptyDraft(), name: 'Orez', nameEn: 'Rice', portions: [piece, handful, cup] }
    askPortions.mockResolvedValueOnce({ food: 'Orez', portions: [{ name: 'pumn', nameEn: 'Handful' }] })

    expect((await translateDraft(rice)).portions).toEqual([piece, { ...handful, nameEn: 'handful' }, cup])
    expect(askPortions).toHaveBeenCalledExactlyOnceWith({ food: 'Orez', portions: [{ name: 'pumn', nameEn: null }] })

    askPortions.mockRejectedValueOnce(new Error('offline'))
    expect(await translateDraft(rice)).toEqual(rice)
  })
})

it('finds the values 100 g of food can not have', () => {
  const values = { kcal: 112, proteinG: 23.1, carbsG: 0.2, fatG: 1.7, fiberG: null, sodiumMg: 760 }
  expect(impossibleValues(values)).toEqual([])
  expect(impossibleValues({ ...values, kcal: 1120, sodiumMg: 760_000 }).map((f) => f.highest)).toEqual([900, 40_000])
})
