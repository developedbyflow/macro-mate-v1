import { describe, expect, it } from 'vitest'
import { barcodeProblem, cleanBarcode, foodWithBarcode } from './barcode'
import { food } from './test-data'

describe('cleanBarcode', () => {
  it('keeps only the digits', () => {
    expect(cleanBarcode('5 941884 005192')).toBe('5941884005192')
    expect(cleanBarcode('abc')).toBe('')
  })
})

describe('barcodeProblem', () => {
  it('accepts the codes found on products', () => {
    for (const code of ['5941884005192', '5941360016247', '20529963', '036000291452', '04252614']) expect(barcodeProblem(code)).toBeNull()
  })

  it('accepts a food without a code', () => {
    expect(barcodeProblem('')).toBeNull()
  })

  it('notices a wrong digit and two digits typed the other way round', () => {
    expect(barcodeProblem('5941884005193')).toBe('digit')
    expect(barcodeProblem('5941884005912')).toBe('digit')
  })

  it('notices a missing digit', () => {
    expect(barcodeProblem('59418840051')).toBe('length')
  })
})

describe('foodWithBarcode', () => {
  const mix = food({ name: 'Mix fructe tropicale', category: 'fruits', kcal: 91, barcode: '5941884005192' })

  it('finds the food that has the code', () => {
    expect(foodWithBarcode('5941884005192', [mix])).toBe(mix)
  })

  it('leaves out deleted foods and foods without a code', () => {
    expect(foodWithBarcode('5941884005192', [{ ...mix, deletedAt: '2026-12-26T10:00:00Z' }])).toBeUndefined()
    expect(foodWithBarcode('', [{ ...mix, barcode: '' }])).toBeUndefined()
  })
})
