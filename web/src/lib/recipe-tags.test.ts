import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { dietOf, dietOfFoods, replaceTag, suitsDiet, tagFrom, tagLabel, tagsOf, tagsOfKitchen } from './recipe-tags'
import { food, variant } from './test-data'

const tofu = food({ name: 'Tofu', category: 'legumes', kcal: 120 })
const spinach = food({ name: 'Spanac', category: 'vegetables', kcal: 23 })
const egg = food({ name: 'Ou', category: 'eggs', kcal: 143 })
const chicken = food({ name: 'Piept de pui', category: 'poultry', kcal: 110 })
const oil = food({ name: 'Ulei de masline', nameEn: 'Olive oil', category: 'oils_fats', kcal: 884 })
const butter = food({ name: 'Unt', nameEn: 'Butter', category: 'oils_fats', kcal: 717 })
const lard = food({ name: 'Untura de porc', category: 'oils_fats', kcal: 900 })
const honey = food({ name: 'Miere', category: 'sweets', kcal: 304 })
const pizza = food({ name: 'Pizza', category: 'ready_meals', kcal: 260 })

describe('the diet read from the ingredients', () => {
  it('knows plants, eggs and meat', () => {
    expect(dietOfFoods([tofu, spinach, oil])).toBe('vegan')
    expect(dietOfFoods([egg, spinach, oil])).toBe('vegetarian')
    expect(dietOfFoods([chicken, egg, butter])).toBe('carnivore')
    expect(dietOfFoods([chicken, spinach])).toBeNull()
  })

  it('tells butter and lard apart from oils by their name', () => {
    expect(dietOfFoods([spinach, butter])).toBe('vegetarian')
    expect(dietOfFoods([spinach, lard])).toBeNull()
  })

  it('never says more than it can know', () => {
    expect(dietOfFoods([spinach, honey])).toBe('vegetarian')
    expect(dietOfFoods([spinach, pizza])).toBeNull()
    expect(dietOfFoods([spinach, undefined])).toBeNull()
    expect(dietOfFoods([])).toBeNull()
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
    expect(suitsDiet('vegetarian', 'vegan')).toBe(false)
    expect(suitsDiet(null, 'vegan')).toBe(false)
  })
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
