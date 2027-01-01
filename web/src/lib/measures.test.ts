import { describe, expect, it } from 'vitest'
import type { Measurement } from '@/api/types'
import { isMeasureTaken, ownMeasures, readingsOf } from './measures'

function row(date: string, measure: string, value: number, unit = 'cm') {
  return { id: `${measure}-${date}`, date, measure, unit, value } as Measurement
}

describe('ownMeasures', () => {
  it('lists each one once, without the waist, with the newest unit', () => {
    const rows = [row('2027-01-01', 'waist', 90), row('2027-01-01', 'Solduri', 100), row('2027-01-02', 'Grasime', 20), row('2027-01-08', 'solduri', 99), row('2027-01-09', 'Grasime', 19, '%')]
    expect(ownMeasures(rows)).toEqual([
      { name: 'Grasime', unit: '%' },
      { name: 'solduri', unit: 'cm' },
    ])
  })
})

describe('readingsOf', () => {
  it('keeps only the values of that measure', () => {
    const rows = [row('2027-01-01', 'waist', 90), row('2027-01-01', 'Șolduri', 100), row('2027-01-08', 'solduri', 99)]
    expect(readingsOf(rows, 'solduri').map((r) => r.value)).toEqual([100, 99])
    expect(readingsOf(rows, 'waist').map((r) => r.value)).toEqual([90])
  })
})

describe('isMeasureTaken', () => {
  it('knows ours in both languages and the ones they made', () => {
    const own = [{ name: 'Solduri', unit: 'cm' as const }]
    for (const name of ['Talie', 'waist', 'GREUTATE', 'solduri']) expect(isMeasureTaken(name, own), name).toBe(true)
    expect(isMeasureTaken('Brat', own)).toBe(false)
  })
})
