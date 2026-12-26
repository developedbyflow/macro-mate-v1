import { useState } from 'react'
import type { RecipeVariant, VariantIngredient } from '@/api/types'
import { scaleToKcal, variantTotals, type FoodsById } from '@/lib/nutrition'
import { variantName } from '@/lib/recipes'
import { newId } from '@/db/mutations'
import { useFoodsById } from './use-data'

export type VariantDraft = Pick<RecipeVariant, 'name' | 'servings' | 'ingredients'>

type Entry = {
  id: string
  /** Not in the recipe yet. */
  isNew: boolean
  draft: VariantDraft
  changed: boolean
  /** The calories asked for, and the grams they are computed from, so that trying several values doesn't add up the rounding. */
  target: { kcal: number; from: VariantDraft } | null
}

/** One named by the app has no name here, so it is named again when the calories change. */
export function variantDraft({ name, servings, ingredients }: RecipeVariant, foods: FoodsById): VariantDraft {
  const byApp = name === variantName(variantTotals({ servings, ingredients } as RecipeVariant, foods).perServing.kcal)
  return { name: byApp ? '' : name, servings, ingredients: ingredients.map((i) => ({ ...i })) }
}

function stateOf({ id, isNew, draft, changed, target }: Entry, foods: FoodsById, change: (next: (entry: Entry) => Partial<Entry>) => void) {
  const totals = variantTotals(draft as RecipeVariant, foods)
  const suggestedName = variantName(target?.kcal ?? totals.perServing.kcal)
  const update = (next: Partial<VariantDraft>, rest: Partial<Entry> = {}) => change((entry) => ({ draft: { ...entry.draft, ...next }, ...rest }))

  function setKcal(kcal: number, servings = draft.servings) {
    const from = target?.from ?? draft
    update({ servings, ingredients: scaleToKcal({ ...from, servings } as RecipeVariant, kcal, foods) }, { target: { kcal, from } })
  }

  return {
    id,
    isNew,
    draft,
    changed,
    totals,
    suggestedName,
    kcal: target?.kcal ?? Math.round(totals.perServing.kcal),
    /** What to save: a variant that nobody named is called after its calories. */
    toSave: { id, isNew, changed, ...draft, name: draft.name.trim() || suggestedName },
    setName: (name: string) => update({ name }),
    setKcal: (kcal: number) => setKcal(kcal),
    setServings: (servings: number) => (target ? setKcal(target.kcal, servings) : update({ servings })),
    setIngredients: (ingredients: VariantIngredient[]) => update({ ingredients }, { target: null }),
  }
}

export type VariantDraftState = ReturnType<typeof stateOf>

/** The variants of a recipe while someone writes them. One without an id is new. */
export function useVariantDrafts(initial: { id?: string; draft: VariantDraft }[]) {
  const foods = useFoodsById()
  const [entries, setEntries] = useState<Entry[]>(() => initial.map(({ id, draft }) => ({ id: id ?? newId(), isNew: id == null, draft, changed: false, target: null })))
  const [removedIds, setRemovedIds] = useState<string[]>([])

  return {
    variants: entries.map((entry) =>
      stateOf(entry, foods, (next) => setEntries((all) => all.map((e) => (e.id === entry.id ? { ...e, ...next(e), changed: true } : e)))),
    ),
    /** The saved ones that are gone from the form. */
    removedIds,
    /** Returns its id. */
    add(draft: VariantDraft) {
      const id = newId()
      setEntries((all) => [...all, { id, isNew: true, draft, changed: false, target: null }])
      return id
    },
    remove({ id, isNew }: Pick<Entry, 'id' | 'isNew'>) {
      setEntries((all) => all.filter((e) => e.id !== id))
      if (!isNew) setRemovedIds((ids) => [...ids, id])
    },
  }
}

/** The same ingredients, for a variant that has no name yet. */
export function copyOf({ servings, ingredients }: VariantDraft): VariantDraft {
  return { name: '', servings, ingredients: ingredients.map((i) => ({ ...i })) }
}
