import { describe, expect, it } from 'vitest'
import type { Food } from '@/api/types'
import { addSeasoning, groupsToSave, ingredientGroups, putInVariant, removeFromVariant, removeSeasoning, seasoningGrams, startingIngredients, swapInVariant, variantGroups } from './recipe-ingredients'

const dish = {
  ingredientFoodIds: ['turkey', 'oil', 'salt', 'rice', 'cabbage'],
  seasonings: [
    { foodId: 'oil', forFoodId: 'turkey' },
    { foodId: 'salt', forFoodId: 'turkey' },
    { foodId: 'salt', forFoodId: 'rice' },
  ],
}
const groups = [
  { foodId: 'turkey', seasonings: ['oil', 'salt'] },
  { foodId: 'rice', seasonings: ['salt'] },
  { foodId: 'cabbage', seasonings: [] },
]
const food = (over: Partial<Food>) => ({ sodiumMg: 0, portions: [], ...over }) as unknown as Food

describe('the ingredients of a recipe', () => {
  it('puts each seasoning under its ingredient, and back', () => {
    expect(ingredientGroups(dish)).toEqual(groups)
    expect(groupsToSave(groups)).toEqual(dish)
  })

  it('never hides an ingredient', () => {
    const alone = (ids: string[]) => ids.map((foodId) => ({ foodId, seasonings: [] }))
    expect(ingredientGroups({ ingredientFoodIds: ['oil', 'rice'], seasonings: null })).toEqual(alone(['oil', 'rice']))
    expect(ingredientGroups({ ingredientFoodIds: ['oil'], seasonings: [{ foodId: 'oil', forFoodId: 'turkey' }] })).toEqual(alone(['oil']))
    const circle = [
      { foodId: 'a', forFoodId: 'b' },
      { foodId: 'b', forFoodId: 'a' },
    ]
    expect(ingredientGroups({ ingredientFoodIds: ['a', 'b'], seasonings: circle })).toEqual(alone(['a', 'b']))
  })

  it('moves an ingredient under another one', () => {
    expect(addSeasoning(groups, 'turkey', 'cabbage')).toEqual([{ foodId: 'turkey', seasonings: ['oil', 'salt', 'cabbage'] }, groups[1]])
    expect(addSeasoning(groups, 'cabbage', 'rice')[1]).toEqual({ foodId: 'cabbage', seasonings: ['rice', 'salt'] })
    expect(addSeasoning(groups, 'rice', 'salt')).toEqual(groups)
    expect(addSeasoning(groups, 'rice', 'rice')).toEqual(groups)
  })

  it('takes a seasoning off one ingredient only', () => {
    expect(removeSeasoning(groups, 'rice', 'salt').map((g) => g.seasonings)).toEqual([['oil', 'salt'], [], []])
  })
})

describe('the ingredients of a variant', () => {
  const foods = new Map([
    ['turkey', food({})],
    ['oil', food({ portions: [{ name: null, nameEn: null, grams: 10 }] })],
    ['salt', food({ sodiumMg: 40000 })],
    ['sauce', food({ portions: [{ name: 'recipient', nameEn: null, grams: 300 }] })],
  ])
  const list = startingIngredients(dish, foods)

  it('starts from the recipe, with little of each seasoning', () => {
    expect(list.map((x) => [x.foodId, x.grams, x.forFoodId])).toEqual([
      ['turkey', 100, null],
      ['oil', 10, 'turkey'],
      ['salt', 1, 'turkey'],
      ['rice', 100, null],
      ['salt', 1, 'rice'],
      ['cabbage', 100, null],
    ])
    expect(seasoningGrams(foods.get('sauce'))).toBe(5)
  })

  it('groups them, and one without its ingredient stands alone', () => {
    expect(variantGroups(list)).toEqual([
      { index: 0, seasonings: [1, 2] },
      { index: 3, seasonings: [4] },
      { index: 5, seasonings: [] },
    ])
    expect(variantGroups([{ foodId: 'oil', grams: 10, forFoodId: 'turkey' }])).toEqual([{ index: 0, seasonings: [] }])
  })

  it('adds a food, or changes its grams in that place', () => {
    expect(putInVariant(list, 'lemon', 20)).toEqual([...list, { foodId: 'lemon', grams: 20, forFoodId: null }])
    const salted = putInVariant(list, 'salt', 2, 'rice')
    expect(salted.filter((x) => x.foodId === 'salt').map((x) => x.grams)).toEqual([1, 2])
    expect(putInVariant(list, 'salt', 2)).toHaveLength(list.length + 1)
  })

  it('removes an ingredient with its seasonings, but keeps them when it is swapped', () => {
    expect(removeFromVariant(list, 0).map((x) => x.foodId)).toEqual(['rice', 'salt', 'cabbage'])
    expect(removeFromVariant(list, 2).map((x) => x.foodId)).toEqual(['turkey', 'oil', 'rice', 'salt', 'cabbage'])
    const swapped = swapInVariant(list, 0, 'chicken', 120)
    expect(swapped.slice(0, 3).map((x) => [x.foodId, x.grams, x.forFoodId])).toEqual([
      ['chicken', 120, null],
      ['oil', 10, 'chicken'],
      ['salt', 1, 'chicken'],
    ])
    expect(swapped[4].forFoodId).toBe('rice')
  })
})
