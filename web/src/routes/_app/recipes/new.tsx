import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/app/page-header'
import { ReadOnlyPage } from '@/components/app/read-only-page'
import { RecipeForm } from '@/components/app/recipe-form'
import { emptyRecipe, type RecipeDraft } from '@/lib/recipes'
import { createRecipe, type EditedVariant } from '@/db/recipes'
import { useCanEditKitchen } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'

export const Route = createFileRoute('/_app/recipes/new')({
  component: NewRecipePage,
})

function NewRecipePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ownerId = useOwnerId()
  const canEdit = useCanEditKitchen()

  async function save(draft: RecipeDraft, [{ name, servings, ingredients }]: EditedVariant[]) {
    const id = await createRecipe(draft, { name, servings, ingredients }, ownerId)
    await navigate({ to: '/recipes/$recipeId', params: { recipeId: id }, replace: true })
  }

  if (!canEdit) return <ReadOnlyPage title={t('recipes.new.title')} />
  return (
    <>
      <PageHeader title={t('recipes.new.title')} back />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-8 lg:mx-0 lg:max-w-none lg:px-8">
        <RecipeForm initial={emptyRecipe()} variants={[{ draft: { name: '', servings: 1, ingredients: [] } }]} submitLabel={t('recipes.saveRecipe')} onSubmit={save} />
      </main>
    </>
  )
}
