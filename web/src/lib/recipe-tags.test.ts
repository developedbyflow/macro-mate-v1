import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { dietOf, dietsToChoose, readDiet, replaceTag, suitsDiet, tagFrom, tagLabel, tagsOf, tagsOfKitchen } from './recipe-tags'
import { food, variant } from './test-data'

const tofu = food({ name: 'Tofu', category: 'legumes', kcal: 120 })
const spinach = food({ name: 'Spanac', category: 'vegetables', kcal: 23 })
const egg = food({ name: 'Ou', category: 'eggs', kcal: 143 })
const chicken = food({ name: 'Piept de pui', category: 'poultry', kcal: 110 })
const oil = food({ name: 'Ulei de masline', nameEn: 'Olive oil', category: 'oils_fats', kcal: 884 })
const butter = food({ name: 'Unt', nameEn: 'Butter', category: 'oils_fats', kcal: 717 })
const lard = food({ name: 'Untura de porc', category: 'oils_fats', kcal: 900 })
const cheese = food({ name: 'Telemea', category: 'cheese', kcal: 260 })
const salmon = food({ name: 'Somon', category: 'fish_seafood', kcal: 208 })
const honey = food({ name: 'Miere', category: 'sweets', kcal: 304 })
const pizza = food({ name: 'Pizza', category: 'ready_meals', kcal: 260 })

describe('the diet read from the ingredients', () => {
  it('knows plants, eggs and meat', () => {
    expect(readDiet([tofu, spinach, oil])).toBe('vegan')
    expect(readDiet([egg, spinach, oil])).toBe('ovo')
    expect(readDiet([cheese, spinach, oil])).toBe('lacto')
    expect(readDiet([egg, cheese, spinach])).toBe('ovo_lacto')
    expect(readDiet([chicken, egg, butter])).toBe('carnivore')
    expect(readDiet([chicken, spinach])).toBe('mixed')
    expect(readDiet([salmon, spinach, egg, butter])).toBe('pescatarian')
    expect(readDiet([salmon])).toBe('pescatarian')
    expect(readDiet([salmon, chicken])).toBe('carnivore')
    expect(readDiet([salmon, chicken, spinach])).toBe('mixed')
  })

  it('tells butter and lard apart from oils by their name', () => {
    expect(readDiet([spinach, butter])).toBe('lacto')
    expect(readDiet([spinach, lard])).toBe('mixed')
  })

  it('never says more than it can know', () => {
    expect(readDiet([spinach, honey])).toBe('vegetarian')
    expect(readDiet([spinach, honey, egg])).toBe('ovo')
    expect(readDiet([spinach, honey, cheese])).toBe('lacto')
    expect(readDiet([chicken, honey])).toBe('mixed')
    expect(readDiet([honey, egg, cheese])).toBe('ovo_lacto')
    const sweet = (name: string) => food({ name, category: 'sweets', kcal: 300 })
    for (const name of ['Zahar brun', 'Zahăr', 'Eritritol', 'Sirop de artar', 'Sugar']) expect(readDiet([spinach, sweet(name)])).toBe('vegan')
    for (const name of ['Ciocolata neagra 85%', 'Jeleuri fara zahar', 'Sugar-free gummies']) {
      expect(readDiet([spinach, sweet(name)])).toBe('vegetarian')
      expect(readDiet([cheese, sweet(name)])).toBe('vegetarian')
    }
    expect(readDiet([spinach, pizza])).toBe('unknown')
    expect(readDiet([spinach, undefined])).toBe('unknown')
    expect(readDiet([])).toBe('empty')
  })

  it('looks at the variants too, unless someone chose the diet', () => {
    const foods = new Map([tofu, spinach, chicken].map((f) => [f.id, f]))
    const recipe = { diet: 'auto', ingredientFoodIds: [tofu.id, spinach.id] }
    const withChicken = variant({ recipeId: 'r', ingredients: [{ foodId: chicken.id, grams: 100 }] })
    expect(dietOf(recipe, [], foods)).toBe('vegan')
    expect(dietOf(recipe, [withChicken], foods)).toBeNull()
    expect(dietOf({ ...recipe, diet: null }, [], foods)).toBe('vegan')
    expect(dietOf({ ...recipe, diet: 'none' }, [], foods)).toBeNull()
    expect(dietOf({ ...recipe, diet: 'vegetarian' }, [withChicken], foods)).toBe('vegetarian')
  })

  it('shows the vegan recipes to vegetarians, not the other way around', () => {
    expect(suitsDiet('vegan', 'vegetarian')).toBe(true)
    expect(suitsDiet('ovo', 'vegetarian')).toBe(true)
    expect(suitsDiet('vegan', 'lacto')).toBe(true)
    expect(suitsDiet('ovo', 'lacto')).toBe(false)
    expect(suitsDiet('ovo_lacto', 'ovo')).toBe(false)
    expect(suitsDiet('vegetarian', 'lacto')).toBe(false)
    expect(suitsDiet('lacto', 'pescatarian')).toBe(true)
    expect(suitsDiet('pescatarian', 'vegetarian')).toBe(false)
    expect(suitsDiet('vegetarian', 'vegan')).toBe(false)
    expect(suitsDiet(null, 'vegan')).toBe(false)
  })
})

it('offers in the filter the diets of the recipes, and vegetarian for all without meat', () => {
  expect(dietsToChoose(['lacto', 'vegan', null])).toEqual(['vegetarian', 'lacto', 'vegan'])
  expect(dietsToChoose(['pescatarian', null])).toEqual(['pescatarian'])
  expect(dietsToChoose([null])).toEqual([])
})

describe('tags', () => {
  afterEach(() => i18n.changeLanguage('ro'))

  it('recognizes a typed tag it already has', () => {
    expect(tagFrom(' Cina ', [])).toBe('dinner')
    expect(tagFrom('Dinner', [])).toBe('dinner')
    expect(tagFrom('fara lactoza', ['Fără lactoză'])).toBe('Fără lactoză')
    expect(tagFrom(' de post ', [])).toBe('de post')
    expect(tagFrom('a'.repeat(50), [])).toHaveLength(40)
    expect(tagFrom('  ', [])).toBeNull()
  })

  it('keeps the meals first, in the order of the day', () => {
    expect(tagsOf({ tags: ['rapid', 'de post', 'dinner', 'breakfast'] })).toEqual(['breakfast', 'dinner', 'de post', 'rapid'])
    expect(tagsOf({ tags: null })).toEqual([])
  })

  it('lists those of the kitchen once, without the meals', () => {
    expect(tagsOfKitchen([{ name: 'rapid' }, { name: 'rapid' }], [{ tags: ['dinner', 'Rapid', 'air fryer'] }, { tags: null }])).toEqual(['air fryer', 'rapid'])
  })

  it('renames or removes one', () => {
    expect(replaceTag(['dinner', 'La pachet'], 'la pachet', 'pentru birou')).toEqual(['dinner', 'pentru birou'])
    expect(replaceTag(['dinner', 'la pachet'], 'la pachet')).toEqual(['dinner'])
  })

  it('translates only the meals', async () => {
    await i18n.changeLanguage('en')
    expect(tagLabel('dinner')).toBe('dinner')
    expect(tagLabel('la pachet')).toBe('la pachet')
  })
})
