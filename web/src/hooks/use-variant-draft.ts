import { useState } from 'react'
import type { RecipeVariant, VariantIngredient } from '@/api/types'
import { scaleToKcal, variantTotals } from '@/lib/nutrition'
import { variantName } from '@/lib/recipes'
import { useFoodsById } from './use-data'

export type VariantDraft = Pick<RecipeVariant, 'name' | 'servings' | 'ingredients'>

/** A variant while someone writes it, on its page or together with a new recipe. */
export function useVariantDraft(initial: VariantDraft) {
  const foods = useFoodsById()
  const [draft, setDraft] = useState(initial)
  const [changed, setChanged] = useState(false)
  // The calories asked for, and the grams they are computed from, so that trying several values doesn't add up the rounding.
  const [target, setTarget] = useState<{ kcal: number; from: VariantDraft } | null>(null)

  const totals = variantTotals(draft as RecipeVariant, foods)
  const suggestedName = variantName(target?.kcal ?? totals.perServing.kcal)

  function update(next: Partial<VariantDraft>) {
    setDraft((d) => ({ ...d, ...next }))
    setChanged(true)
  }

  function setKcal(kcal: number, servings = draft.servings) {
    const from = target?.from ?? draft
    setTarget({ kcal, from })
    update({ servings, ingredients: scaleToKcal({ ...from, servings } as RecipeVariant, kcal, foods) })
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
    setIngredients(ingredients: VariantIngredient[]) {
      setTarget(null)
      update({ ingredients })
    },
  }
}

export type VariantDraftState = ReturnType<typeof useVariantDraft>
