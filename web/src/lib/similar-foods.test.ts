import { describe, expect, it } from 'vitest'
import { similarFoods } from './similar-foods'
import { food } from './test-data'

const olympus = food({ name: 'Iaurt grecesc', nameEn: 'Greek yogurt', brand: 'Olympus', category: 'dairy', kcal: 120 })
const banana = food({ name: 'Banană', nameEn: 'Banana', category: 'fruits', kcal: 89 })
const chicken = food({ name: 'Piept de pui', nameEn: 'Chicken breast', category: 'meat', kcal: 120 })
const foods = [olympus, banana, chicken]

describe('similarFoods', () => {
  it('finds the same product however the brand was written', () => {
    expect(similarFoods({ name: 'iaurt olympus' }, foods)).toEqual([olympus])
    expect(similarFoods({ name: 'Olympus Iaurt Grecesc 10% grăsime', brand: 'Olympus' }, foods)).toEqual([olympus])
    expect(similarFoods({ name: '', nameEn: 'Greek yogurt', brand: 'OLYMPUS' }, foods)).toEqual([olympus])
  })

  it('forgives accents and one wrong letter', () => {
    expect(similarFoods({ name: 'banane' }, foods)).toEqual([banana])
  })

  it('leaves out other brands, other percentages and other foods', () => {
    expect(similarFoods({ name: 'Iaurt grecesc', brand: 'Zuzu' }, foods)).toEqual([])
    expect(similarFoods({ name: 'Piept de curcan' }, foods)).toEqual([])
    const light = food({ name: 'Iaurt grecesc 2%', brand: 'Olympus', category: 'dairy', kcal: 70 })
    expect(similarFoods({ name: 'Iaurt grecesc 10%', brand: 'Olympus' }, [light])).toEqual([])
  })

  it('says nothing before there is a name', () => {
    expect(similarFoods({ name: '', nameEn: '', brand: '' }, foods)).toEqual([])
    expect(similarFoods({ name: 'iaurt' }, foods)).toEqual([])
  })

  it('shows the closest first, three at most', () => {
    const more = ['Iaurt grecesc cu miere', 'Iaurt grecesc', 'Iaurt grecesc light', 'Iaurt grecesc bio'].map((name) => food({ name, category: 'dairy', kcal: 100 }))
    const found = similarFoods({ name: 'iaurt grecesc' }, more)
    expect(found).toHaveLength(3)
    expect(found[0]).toBe(more[1])
  })
})
