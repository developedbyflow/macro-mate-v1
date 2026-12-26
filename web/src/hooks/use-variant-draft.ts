import { useState } from 'react'
import type { RecipeVariant, VariantIngredient } from '@/api/types'
import { scaleToKcal, variantTotals, type FoodsById } from '@/lib/nutrition'
import { variantName } from '@/lib/recipes'
import { useFoodsById } from './use-data'

export type VariantDraft = Pick<RecipeVariant, 'name' | 'servings' | 'ingredients'>

type Entry = {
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

function stateOf({ draft, changed, target }: Entry, foods: FoodsById, change: (next: (entry: Entry) => Partial<Entry>) => void) {
  const totals = variantTotals(draft as RecipeVariant, foods)
  const suggestedName = variantName(target?.kcal ?? totals.perServing.kcal)
  const update = (next: Partial<VariantDraft>, rest: Partial<Entry> = {}) => change((entry) => ({ draft: { ...entry.draft, ...next }, ...rest }))

  function setKcal(kcal: number, servings = draft.servings) {
    const from = target?.from ?? draft
    update({ servings, ingredients: scaleToKcal({ ...from, servings } as RecipeVariant, kcal, foods) }, { target: { kcal, from } })
  }

  return {
    draft,
    changed,
    totals,
    suggestedName,
    kcal: target?.kcal ?? Math.round(totals.perServing.kcal),
    /** What to save: a variant that nobody named is called after its calories. */
    toSave: { ...draft, name: draft.name.trim() || suggestedName },
    setName: (name: string) => update({ name }),
    setKcal: (kcal: number) => setKcal(kcal),
    setServings: (servings: number) => (target ? setKcal(target.kcal, servings) : update({ servings })),
    setIngredients: (ingredients: VariantIngredient[]) => update({ ingredients }, { target: null }),
  }
}

export type VariantDraftState = ReturnType<typeof stateOf>

/** The variants of a recipe while someone writes them. */
export function useVariantDrafts(initial: VariantDraft[]): VariantDraftState[] {
  const foods = useFoodsById()
  const [entries, setEntries] = useState<Entry[]>(() => initial.map((draft) => ({ draft, changed: false, target: null })))
  return entries.map((entry, index) =>
    stateOf(entry, foods, (next) => setEntries((all) => all.map((e, i) => (i === index ? { ...e, ...next(e), changed: true } : e)))),
  )
}

export function useVariantDraft(initial: VariantDraft): VariantDraftState {
  return useVariantDrafts([initial])[0]
}
