import { Link, useNavigate } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Recipe, RecipeVariant } from '@/api/types'
import { Button } from '@/components/ui/button'
import { useCanEditKitchen, useFoodsById } from '@/hooks/use-data'
import { foodLabel } from '@/lib/food-state'
import { grams, servings } from '@/lib/format'
import { variantGrades, variantTotals } from '@/lib/nutrition'
import { ingredientGroups, variantGroups } from '@/lib/recipe-ingredients'
import { GradeBadges } from './badges'
import { Chip } from './filters'
import { MacroLine } from './nutrients'

type Line = { foodId: string; grams?: number }

/** The ingredients, with the grams of the variant picked above them. */
export function RecipeIngredientsCard({ recipe, variants, variantId }: { recipe: Recipe; variants: RecipeVariant[]; variantId?: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const foods = useFoodsById()
  const canEdit = useCanEditKitchen()

  const kcalOf = (v: RecipeVariant) => variantTotals(v, foods).perServing.kcal
  const sorted = [...variants].sort((a, b) => kcalOf(a) - kcalOf(b))
  const variant = sorted.find((v) => v.id === variantId) ?? sorted[0]
  const totals = variant && variantTotals(variant, foods)
  const lines: { main: Line; seasonings: Line[] }[] = variant
    ? variantGroups(variant.ingredients).map((g) => ({ main: variant.ingredients[g.index], seasonings: g.seasonings.map((i) => variant.ingredients[i]) }))
    : ingredientGroups(recipe).map((g) => ({ main: { foodId: g.foodId }, seasonings: g.seasonings.map((foodId) => ({ foodId })) }))

  const line = ({ foodId, grams: weight }: Line) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className="min-w-0">{foodLabel(foods.get(foodId)) ?? t('fallback.deletedFood')}</span>
      {weight != null && <span className="shrink-0 tabular-nums">{grams(weight)}</span>}
    </div>
  )

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="font-semibold">{t('recipes.ingredients')}</h2>
        {variant && (
          <Button size="sm" variant="secondary" nativeButton={false} render={<Link to="/recipes/$recipeId/variants/$variantId" params={{ recipeId: recipe.id, variantId: variant.id }} />}>
            {canEdit && <Pencil className="size-3.5" />} {canEdit ? t('recipes.detail.editVariant') : t('recipes.detail.allValues')}
          </Button>
        )}
      </div>

      {(variants.length > 0 || canEdit) && (
        <div role="group" aria-label={t('recipes.detail.variants')} className="flex flex-wrap items-center gap-1.5">
          {sorted.map((v) => (
            <Chip
              key={v.id}
              active={v.id === variant?.id}
              onClick={() => void navigate({ to: '/recipes/$recipeId', params: { recipeId: recipe.id }, search: { variant: v.id }, replace: true, resetScroll: false })}
            >
              <span className="max-w-56 truncate">{v.name}</span>
            </Chip>
          ))}
          {canEdit && (
            <Link
              to="/recipes/$recipeId/variants/$variantId"
              params={{ recipeId: recipe.id, variantId: 'new' }}
              search={variant && { from: variant.id }}
              className="flex h-7 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Plus className="size-3" /> {t('recipes.detail.addVariant')}
            </Link>
          )}
        </div>
      )}

      {variant && totals ? (
        <div className="space-y-1 rounded-xl bg-muted/50 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MacroLine n={totals.perServing} className="text-sm" />
            <span className="flex gap-1">
              <GradeBadges grades={variantGrades(variant, foods)} />
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('recipes.detail.perServing')} · {servings(variant.servings)} · {t('recipes.detail.gramsPerServing', { grams: Math.round(totals.gramsPerServing) })}
          </p>
          {variant.servings > 1 && <p className="text-xs text-muted-foreground">{t('recipes.detail.gramsForAll', { servings: servings(variant.servings) })}</p>}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('recipes.detail.noVariants')}</p>
      )}

      <ul className="divide-y text-sm">
        {lines.map(({ main, seasonings }, index) => (
          <li key={index} className="space-y-1.5 py-2.5 last:pb-0">
            <div className="font-medium">{line(main)}</div>
            {seasonings.length > 0 && (
              <ul className="space-y-1 border-l-2 border-carbs/50 pl-3 text-muted-foreground">
                {seasonings.map((seasoning) => (
                  <li key={seasoning.foodId}>{line(seasoning)}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
