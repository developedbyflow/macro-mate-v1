import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/app/page-header'
import { ReadOnlyPage } from '@/components/app/read-only-page'
import { RecipeForm } from '@/components/app/recipe-form'
import { saveRecipe, type EditedVariants } from '@/db/recipes'
import { useCanEditKitchen, useFoodsById, useLoadedRecipeVariants, useRecipe } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { copyOf, variantDraft } from '@/hooks/use-variant-draft'
import { byKcal } from '@/lib/nutrition'
import { startingIngredients } from '@/lib/recipe-ingredients'
import type { RecipeDraft } from '@/lib/recipes'

export const Route = createFileRoute('/_app/recipes/$recipeId/edit')({
  validateSearch: (search: Record<string, unknown>): { variant?: string; add?: boolean } => ({
    variant: typeof search.variant === 'string' ? search.variant : undefined,
    /** Starts with one more variant, like the one in `variant`. */
    add: search.add === true ? true : undefined,
  }),
  component: EditRecipePage,
})

function EditRecipePage() {
  const { t } = useTranslation()
  const { recipeId } = Route.useParams()
  const { variant: variantId, add } = Route.useSearch()
  const navigate = useNavigate()
  const { history } = useRouter()
  const ownerId = useOwnerId()
  const recipe = useRecipe(recipeId)
  const variants = useLoadedRecipeVariants(recipeId)
  const foods = useFoodsById()
  const canEdit = useCanEditKitchen()

  async function save(draft: RecipeDraft, edited: EditedVariants) {
    if (!recipe) return
    await saveRecipe(recipe, draft, edited, ownerId)
    toast.success(t('recipes.edit.saved'))
    const shown = edited.variants.find((v) => v.id === edited.shownId)
    // A new variant is shown on the recipe's page. Otherwise back to where it was opened from: that page or the list.
    if (shown?.isNew) await navigate({ to: '/recipes/$recipeId', params: { recipeId }, search: { variant: shown.id }, replace: true })
    else if (history.canGoBack()) history.back()
    else await navigate({ to: '/recipes/$recipeId', params: { recipeId }, replace: true })
  }

  if (!canEdit) return <ReadOnlyPage title={t('recipes.edit.title')} />
  const saved = byKcal(variants ?? [], foods).map((v) => ({ id: v.id, draft: variantDraft(v, foods) }))
  const like = saved.find((v) => v.id === variantId) ?? saved[0]
  return (
    <>
      <PageHeader title={t('recipes.edit.title')} back />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-8 lg:mx-0 lg:max-w-none lg:px-8">
        {recipe && variants && foods.size > 0 && (
          <RecipeForm
            initial={recipe}
            variants={
              !like
                ? [{ draft: { name: '', servings: 1, ingredients: startingIngredients(recipe, foods) } }]
                : add
                  ? [...saved, { draft: copyOf(like.draft) }]
                  : saved
            }
            start={add ? saved.length : Math.max(0, saved.findIndex((v) => v.id === variantId))}
            submitLabel={t('common.save')}
            onSubmit={save}
          />
        )}
      </main>
    </>
  )
}
