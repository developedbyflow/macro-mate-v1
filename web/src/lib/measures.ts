import type { Measurement, WeightEntry } from '@/api/types'
import i18n from '@/i18n'
import { en } from '@/i18n/en'
import { ro } from '@/i18n/ro'
import type { Reading } from './progress'
import { normalize } from './search'

/** The server has the same ones in MeasurementTable.java. */
export const units = ['cm', 'kg', '%'] as const
export type Unit = (typeof units)[number]

export const unitLimits: Record<Unit, { max: number; step: number }> = {
  cm: { max: 300, step: 0.5 },
  kg: { max: 400, step: 0.1 },
  '%': { max: 100, step: 0.1 },
}

/** `name` is a code for ours, and what was typed for someone's own. */
export type Measure = { name: string; unit: Unit }

export const weight: Measure = { name: 'weight', unit: 'kg' }
export const waist: Measure = { name: 'waist', unit: 'cm' }
const ours = ['weight', 'waist'] as const

export const maxMeasureLength = 40

function isOurs(name: string): name is (typeof ours)[number] {
  return (ours as readonly string[]).includes(name)
}

export function isOwnMeasure(measure: Measure) {
  return !isOurs(measure.name)
}

export function measureLabel(measure: Measure) {
  return isOurs(measure.name) ? i18n.t(`progress.measures.${measure.name}`) : measure.name
}

export function isSameMeasure(a: string, b: string) {
  return normalize(a) === normalize(b)
}

function unitOf(text: string): Unit {
  return units.find((unit) => unit === text) ?? 'cm'
}

/** Someone's own measures, each once, with the unit of the newest row. The rows come sorted by day. */
export function ownMeasures(rows: Pick<Measurement, 'measure' | 'unit'>[]): Measure[] {
  const byName = new Map(rows.filter((row) => !isOurs(row.measure)).map((row) => [normalize(row.measure), { name: row.measure, unit: unitOf(row.unit) }]))
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** True also for "Talie" or "Waist", which the app already has. */
export function isMeasureTaken(name: string, own: Measure[]) {
  const names = [...ours, ...ours.flatMap((code) => [ro.progress.measures[code], en.progress.measures[code]]), ...own.map((m) => m.name)]
  return names.some((other) => isSameMeasure(other, name))
}

export function weightReadings(entries: WeightEntry[]): Reading[] {
  return entries.map(({ id, date, weightKg }) => ({ id, date, value: weightKg }))
}

export function readingsOf(rows: Measurement[], name: string): Reading[] {
  return rows.filter((row) => isSameMeasure(row.measure, name)).map(({ id, date, value }) => ({ id, date, value }))
}
