import { Link } from '@tanstack/react-router'
import { ChevronDown, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RecipeVariant } from '@/api/types'
import { Button } from '@/components/ui/button'
import { useCanEditKitchen, useFoodsById } from '@/hooks/use-data'
import { foodLabel } from '@/lib/food-state'
import { grams, servings } from '@/lib/format'
import { variantGrades, variantTotals } from '@/lib/nutrition'
import { variantGroups } from '@/lib/recipe-ingredients'
import { cn } from '@/lib/utils'
import { GradeBadges } from './badges'
import { MacroLine } from './nutrients'

/** A variant on the page of its recipe. It opens in place, so that the grams are next to the steps. */
export function VariantCard({ variant, startsOpen }: { variant: RecipeVariant; startsOpen: boolean }) {
  const { t } = useTranslation()
  const foods = useFoodsById()
  const canEdit = useCanEditKitchen()
  // Null until someone opens or closes it.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const open = chosen ?? startsOpen
  const totals = variantTotals(variant, foods)

  const row = (index: number, small = false) => {
    const { foodId, grams: weight } = variant.ingredients[index]
    return (
      <div className={cn('flex items-baseline justify-between gap-3 text-sm', small ? 'text-muted-foreground' : 'font-medium')}>
        <span className="min-w-0">{foodLabel(foods.get(foodId)) ?? t('fallback.deletedFood')}</span>
        <span className="shrink-0 tabular-nums">{grams(weight)}</span>
      </div>
    )
  }

  return (
    <li className="rounded-xl border bg-background">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setChosen(!open)}
        className="flex w-full items-center gap-3 rounded-xl p-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-medium">{variant.name}</div>
          <MacroLine n={totals.perServing} />
          <div className="text-xs text-muted-foreground">
            {t('recipes.detail.perServing')} · {servings(variant.servings)} · {t('recipes.detail.gramsPerServing', { grams: Math.round(totals.gramsPerServing) })}
          </div>
        </div>
        <GradeBadges grades={variantGrades(variant, foods)} />
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 border-t p-3">
          {variant.servings > 1 && <p className="text-xs text-muted-foreground">{t('recipes.detail.gramsForAll', { servings: servings(variant.servings) })}</p>}
          <ul className="space-y-2.5">
            {variantGroups(variant.ingredients).map(({ index, seasonings }) => (
              <li key={index} className="space-y-1">
                {row(index)}
                {seasonings.length > 0 && (
                  <ul className="space-y-1 border-l-2 border-carbs/50 pl-3">
                    {seasonings.map((i) => (
                      <li key={i}>{row(i, true)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="secondary"
            nativeButton={false}
            render={<Link to="/recipes/$recipeId/variants/$variantId" params={{ recipeId: variant.recipeId, variantId: variant.id }} />}
          >
            {canEdit && <Pencil className="size-3.5" />} {canEdit ? t('recipes.detail.editVariant') : t('recipes.detail.allValues')}
          </Button>
        </div>
      )}
    </li>
  )
}
