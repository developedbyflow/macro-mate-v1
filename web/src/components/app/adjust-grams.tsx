import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Scale, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, ApiError } from '@/api/client'
import type { RecipeVariant, VariantIngredient } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAiStatus } from '@/hooks/use-ai-status'
import { useFoodsById } from '@/hooks/use-data'
import type { VariantDraftState } from '@/hooks/use-variant-draft'
import { foodName } from '@/lib/food-name'
import { foodLabel } from '@/lib/food-state'
import { scaleToKcal } from '@/lib/nutrition'
import { measureLabel } from '@/lib/teaspoons'
import { goalOf, gramsChanges, isOff, perServing } from '@/lib/variant-goal'
import { MacroLine } from './nutrients'

/** Brings the grams of a variant to what its name says: calories are worked out here, a theme like "High protein" by the AI. */
export function AdjustGrams({ variant }: { variant: VariantDraftState }) {
  const { t } = useTranslation()
  const ai = useAiStatus()
  const foods = useFoodsById()
  const [proposed, setProposed] = useState<VariantIngredient[] | null>(null)
  const { draft, totals } = variant
  const { ingredients, servings } = draft
  const name = draft.name.trim()
  const goal = goalOf(name)
  const kcal = goal.kcal ?? totals.perServing.kcal

  const current = useRef(ingredients)
  useEffect(() => {
    current.current = ingredients
  }, [ingredients])

  function propose(next: VariantIngredient[]) {
    const scaled = isOff(perServing({ servings, ingredients: next }, foods).kcal, kcal) ? scaleToKcal({ servings, ingredients: next } as RecipeVariant, kcal, foods) : next
    if (gramsChanges(ingredients, scaled).length === 0) toast.info(t('recipes.adjust.nothing'))
    else setProposed(scaled)
  }

  const ask = useMutation({
    mutationFn: () =>
      api.adjustGrams({
        goal: name,
        kcalPerServing: kcal,
        servings,
        ingredients: ingredients.map(({ foodId, forFoodId, grams }) => {
          const food = foods.get(foodId)
          return {
            name: foodName(food) ?? t('fallback.deletedFood'),
            on: forFoodId ? (foodName(foods.get(forFoodId)) ?? null) : null,
            grams,
            kcal: food?.kcal ?? 0,
            proteinG: food?.proteinG ?? 0,
            carbsG: food?.carbsG ?? 0,
            fatG: food?.fatG ?? 0,
          }
        }),
      }),
  })

  function adjust() {
    if (!goal.themed) return propose(ingredients)
    ask.mutate(undefined, {
      onSuccess: ({ grams }) => {
        // The answer is for the grams from before.
        if (current.current !== ingredients) toast.error(t('recipes.adjust.changedMeanwhile'))
        else propose(ingredients.map((x, i) => ({ ...x, grams: grams[i] ?? x.grams })))
      },
      onError: (error) => toast.error(error instanceof ApiError ? error.message : t('recipes.generate.aiFailed')),
    })
  }

  const useful = totals.total.kcal > 0 && (goal.themed ? ingredients.length > 1 : goal.kcal !== null && isOff(totals.perServing.kcal, goal.kcal))
  if (!useful && !proposed) return null

  return (
    <>
      <Button variant="secondary" size="sm" disabled={ask.isPending || (goal.themed && (!ai.online || !ai.configured))} onClick={adjust}>
        {goal.themed ? <Sparkles className="size-3.5" /> : <Scale className="size-3.5" />}
        {ask.isPending ? t('recipes.tags.thinking') : goal.themed ? t('recipes.adjust.toName', { name }) : t('recipes.adjust.toKcal', { kcal: goal.kcal })}
      </Button>

      <Dialog open={proposed !== null} onOpenChange={(open) => !open && setProposed(null)}>
        <DialogContent>
          {proposed && (
            <>
              <DialogHeader>
                <DialogTitle>{t('recipes.adjust.title', { name })}</DialogTitle>
                <DialogDescription>{t('recipes.adjust.description')}</DialogDescription>
              </DialogHeader>
              <ul className="max-h-[45dvh] divide-y overflow-y-auto rounded-xl border px-3">
                {gramsChanges(ingredients, proposed).map((change, i) => (
                  <li key={i} className="flex items-center gap-2 py-2 text-sm tabular-nums">
                    <span className="min-w-0 flex-1">{foodLabel(foods.get(change.foodId)) ?? t('fallback.deletedFood')}</span>
                    <span className="text-muted-foreground">{measureLabel(foods.get(change.foodId), change.from)}</span>
                    <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
                    <span className="font-semibold">{measureLabel(foods.get(change.foodId), change.to)}</span>
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-muted-foreground">{t('recipes.adjust.before')}</span>
                <MacroLine n={totals.perServing} className="text-sm" />
                <span className="text-muted-foreground">{t('recipes.adjust.after')}</span>
                <MacroLine n={perServing({ servings, ingredients: proposed }, foods)} className="text-sm" />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setProposed(null)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  onClick={() => {
                    variant.setIngredients(proposed)
                    setProposed(null)
                  }}
                >
                  {t('recipes.adjust.apply')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
