import { isSameMeasure, type Measure } from '@/lib/measures'
import { db } from './database'
import { deleteRow, saveRow } from './mutations'

async function rowsOf(name: string) {
  return db.measurements.filter((row) => row.deletedAt == null && isSameMeasure(row.measure, name)).toArray()
}

/** A new name or unit, on everything noted until now. The numbers stay as they are. */
export async function changeMeasure(from: string, to: Measure, ownerId: string) {
  for (const row of await rowsOf(from)) await saveRow('measurements', { ...row, measure: to.name, unit: to.unit }, ownerId)
}

export async function deleteMeasure(name: string) {
  for (const row of await rowsOf(name)) await deleteRow('measurements', row.id)
}
