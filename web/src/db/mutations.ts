import type { Food, RowOf, TableName } from '@/api/types'
import { db, getMeta, kitchenTables, personalTables } from './database'
import { requestSync } from './sync'

type NewRow<T extends TableName> = Omit<RowOf<T>, 'createdAt' | 'updatedAt' | 'deletedAt' | 'version' | 'createdBy' | 'userId' | 'kitchenId'> &
  Partial<Pick<RowOf<T>, 'createdAt' | 'version'>>

export function newId() {
  return crypto.randomUUID()
}

async function foodKitchenId(existing: Record<string, unknown> | undefined, base: boolean) {
  if (existing && 'kitchenId' in existing) return existing.kitchenId as string | null
  return base ? null : ((await getMeta('kitchenId')) ?? null)
}

export async function saveRow<T extends TableName>(table: T, row: NewRow<T>, ownerId: string, options: { base?: boolean } = {}) {
  const now = new Date().toISOString()
  const existing = (await db.table(table).get(row.id)) as Record<string, unknown> | undefined
  const full = {
    ...existing,
    ...row,
    createdAt: (existing?.createdAt as string | undefined) ?? now,
    updatedAt: now,
    deletedAt: null,
    version: (existing?.version as number | undefined) ?? 0,
    ...(personalTables.includes(table)
      ? { userId: (existing?.userId as string | undefined) ?? ownerId }
      : { createdBy: (existing?.createdBy as string | undefined) ?? ownerId }),
    ...(kitchenTables.includes(table) ? { kitchenId: (existing?.kitchenId as string | undefined) ?? (await getMeta('kitchenId')) ?? '' } : {}),
    ...(table === 'foods' ? { kitchenId: await foodKitchenId(existing, options.base ?? false) } : {}),
  }

  await db.transaction('rw', [db.table(table), db.outbox], async () => {
    await db.table(table).put(full)
    await db.outbox.add({ table, op: 'upsert', rowId: row.id, data: full, createdAt: now })
  })
  requestSync()
  return full as unknown as RowOf<T>
}

/** The next scan of this product finds the food. A food keeps the barcode it already has. */
export async function saveBarcode(food: Food, barcode: string, ownerId: string) {
  if (!barcode || food.barcode) return false
  await saveRow('foods', { ...food, barcode }, ownerId)
  return true
}

export async function deleteRow(table: TableName, id: string) {
  const now = new Date().toISOString()
  await db.transaction('rw', [db.table(table), db.outbox], async () => {
    await db.table(table).update(id, { deletedAt: now, updatedAt: now })
    await db.outbox.add({ table, op: 'delete', rowId: id, createdAt: now })
  })
  requestSync()
}

export async function deleteRows(changes: { table: TableName; id: string }[]) {
  for (const change of changes) await deleteRow(change.table, change.id)
}

/** Its variants go with it. */
export async function deleteRecipe(id: string) {
  const variants = await db.recipeVariants.where('recipeId').equals(id).toArray()
  for (const variant of variants.filter((v) => v.deletedAt == null)) await deleteRow('recipeVariants', variant.id)
  await deleteRow('recipes', id)
}
