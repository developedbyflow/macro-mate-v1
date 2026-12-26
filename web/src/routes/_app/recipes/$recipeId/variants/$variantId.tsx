import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Copy, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { RecipeVariant } from '@/api/types'
import { GradeBadges } from '@/components/app/badges'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { IngredientsEditor } from '@/components/app/ingredients-editor'
import { MacroLine, NutrientTable } from '@/components/app/nutrients'
import { PageHeader } from '@/components/app/page-header'
import { ReadOnlyPage } from '@/components/app/read-only-page'
import { VariantKcal, VariantNameAndServings } from '@/components/app/variant-fields'
import { Button } from '@/components/ui/button'
import { newId } from '@/db/mutations'
import { deleteVariant, saveVariant } from '@/db/recipes'
import { useCanEditKitchen, useFoodsById, useRecipe, useVariant } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { useVariantDraft, type VariantDraft } from '@/hooks/use-variant-draft'
import { kcal, servings } from '@/lib/format'
import { variantGrades, variantTotals } from '@/lib/nutrition'
import { startingIngredients } from '@/lib/recipe-ingredients'
import { variantName } from '@/lib/recipes'

export const Route = createFileRoute('/_app/recipes/$recipeId/variants/$variantId')({
  validateSearch: (search: Record<string, unknown>): { from?: string } => ({
    from: typeof search.from === 'string' ? search.from : undefined,
  }),
  component: VariantPage,
})

function VariantPage() {
  const { t } = useTranslation()
  const { recipeId, variantId } = Route.useParams()
  const { from } = Route.useSearch()
  const isNew = variantId === 'new'
  const recipe = useRecipe(recipeId)
  const canEdit = useCanEditKitchen()
  const existing = useVariant(isNew ? (from ?? '') : variantId)
  const foods = useFoodsById()

  const initial = useMemo<VariantDraft | null>(() => {
    if (!recipe || foods.size === 0) return null
    if (isNew && !from) return { name: '', servings: 1, ingredients: startingIngredients(recipe, foods) }
    if (!existing) return null
    // One named by the app is named again when the calories change.
    const named = existing.name !== variantName(variantTotals(existing, foods).perServing.kcal)
    return { name: isNew || !named ? '' : existing.name, servings: existing.servings, ingredients: existing.ingredients.map((i) => ({ ...i })) }
  }, [recipe, existing, isNew, from, foods])

  if (isNew && !canEdit) return <ReadOnlyPage title={t('recipes.variant.newTitle')} />
  if (!recipe || !initial) return <PageHeader title={t('recipes.variant.title')} back />
  return <VariantEditor key={`${variantId}-${from ?? ''}`} recipeId={recipeId} recipeName={recipe.name} variantId={isNew ? null : variantId} initial={initial} />
}

function VariantEditor({ recipeId, recipeName, variantId, initial }: { recipeId: string; recipeName: string; variantId: string | null; initial: VariantDraft }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { history } = useRouter()
  const ownerId = useOwnerId()
  const canEdit = useCanEditKitchen()
  const foods = useFoodsById()
  const variant = useVariantDraft(initial)
  const { draft, totals } = variant
  const [saved, setSaved] = useState(false)
  const dirty = !saved && (variantId === null || variant.changed)
  const scores = variantGrades(draft as RecipeVariant, foods)

  async function save() {
    const id = variantId ?? newId()
    await saveVariant({ id, recipeId, ...variant.toSave }, ownerId)
    setSaved(true)
    toast.success(t('recipes.variant.saved'))
    // Back to where the grams are read. A new one is shown there.
    if (variantId && history.canGoBack()) history.back()
    else await navigate({ to: '/recipes/$recipeId', params: { recipeId }, search: { variant: id }, replace: true })
  }

  return (
    <>
      <PageHeader title={variantId ? draft.name || variant.suggestedName : t('recipes.variant.newTitle')} subtitle={recipeName} back />
      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-4 pb-28 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 lg:space-y-0 lg:px-8">
        <div className="space-y-5">
          {canEdit && <VariantNameAndServings variant={variant} />}

          <section className="space-y-2 rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t('recipes.variant.perServing')}</span>
              <span className="flex gap-1">
                <GradeBadges grades={scores} />
              </span>
            </div>
            <MacroLine n={totals.perServing} className="text-sm" />
            <p className="text-xs text-muted-foreground">
              {!canEdit && `${servings(draft.servings)} · `}
              {t('recipes.variant.wholeRecipe', { kcal: kcal(totals.total.kcal), grams: Math.round(totals.grams) })}
            </p>
            {!variantId && <VariantKcal variant={variant} />}
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">{t('recipes.variant.ingredients')}</h2>
            <IngredientsEditor ingredients={draft.ingredients} onChange={variant.setIngredients} canEdit={canEdit} confirmLabel={t('recipes.variant.addToVariant')} />
          </section>
        </div>

        <div className="space-y-5 lg:sticky lg:top-[4.5rem]">
          <NutrientTable n={totals.perServing} caption={t('recipes.variant.nutrientsCaption')} />

          {variantId && canEdit && (
            <div className="flex flex-col gap-1 border-t pt-4">
              <Button variant="ghost" onClick={() => void navigate({ to: '/recipes/$recipeId/variants/$variantId', params: { recipeId, variantId: 'new' }, search: { from: variantId } })}>
                <Copy className="size-4" /> {t('recipes.variant.duplicate')}
              </Button>
              <ConfirmDelete
                title={t('recipes.variant.deleteTitle')}
                description={t('recipes.variant.deleteDescription')}
                onConfirm={async () => {
                  await deleteVariant({ id: variantId, recipeId }, ownerId)
                  await navigate({ to: '/recipes/$recipeId', params: { recipeId } })
                }}
                trigger={
                  <Button variant="ghost" className="text-destructive">
                    <Trash2 className="size-4" /> {t('recipes.variant.delete')}
                  </Button>
                }
              />
            </div>
          )}
        </div>
      </main>

      {dirty && (
        <div className="pb-safe fixed inset-x-0 bottom-16 z-30 border-t bg-background/95 backdrop-blur-md lg:bottom-0 lg:left-60">
          <div className="mx-auto max-w-2xl px-4 py-3 lg:mx-0 lg:max-w-none lg:px-8">
            <Button size="lg" className="h-12 w-full text-base" onClick={() => void save()} disabled={draft.ingredients.length === 0}>
              {t('recipes.variant.save', { kcal: kcal(totals.perServing.kcal) })}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
