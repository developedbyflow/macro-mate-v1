import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Ban, ChefHat, ChevronRight, Clock, Leaf, Pencil, Plus, Star, Trash2, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { GradeBadges } from '@/components/app/badges'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { MacroLine } from '@/components/app/nutrients'
import { PageHeader } from '@/components/app/page-header'
import { Photo } from '@/components/app/photo'
import { RecipeSteps } from '@/components/app/recipe-steps'
import { RecipeVideo } from '@/components/app/recipe-video'
import { ingredientGroups } from '@/lib/recipe-ingredients'
import { dietOf, isMeal, tagLabel, tagsOf } from '@/lib/recipe-tags'
import { difficultyLabel } from '@/lib/recipes'
import { Button } from '@/components/ui/button'
import { deleteRecipe } from '@/db/mutations'
import { useCanEditKitchen, useFoodsById, useProfile, useRecipe, useRecipeVariants, useUsersById } from '@/hooks/use-data'
import { servings } from '@/lib/format'
import { variantGrades, variantTotals } from '@/lib/nutrition'
import { inProfile, toggleInProfile } from '@/lib/profile'
import { foodLabel } from '@/lib/food-state'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/_app/recipes/$recipeId/')({
  component: RecipePage,
})

/** Opens the list with the recipes like this one. */
const tagLink = 'flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted active:bg-muted'

function RecipePage() {
  const { t } = useTranslation()
  const { recipeId } = Route.useParams()
  const navigate = useNavigate()
  const canEdit = useCanEditKitchen()
  const recipe = useRecipe(recipeId)
  const variants = useRecipeVariants(recipeId)
  const foods = useFoodsById()
  const profile = useProfile()
  const users = useUsersById()

  if (!recipe) return <PageHeader title={t('fallback.recipe')} back />
  if (recipe.deletedAt) {
    return (
      <>
        <PageHeader title={recipe.name} back />
        <p className="p-8 text-center text-sm text-muted-foreground">{t('recipes.detail.deleted')}</p>
      </>
    )
  }

  const favorite = inProfile(profile, 'favoriteRecipeIds', recipe.id)
  const excluded = inProfile(profile, 'excludedRecipeIds', recipe.id)
  const tags = tagsOf(recipe)
  const diet = dietOf(recipe, variants, foods)

  return (
    <>
      <PageHeader
        title={recipe.name}
        back
        actions={
          canEdit && (
            <Button variant="ghost" size="icon" aria-label={t('recipes.detail.edit')} nativeButton={false} render={<Link to="/recipes/$recipeId/edit" params={{ recipeId }} />}>
              <Pencil className="size-5" />
            </Button>
          )
        }
      />
      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-4 pb-8 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-6 lg:space-y-0 lg:px-8">
        <div className={cn('grid items-start gap-4 sm:gap-x-6 lg:col-span-2', recipe.photoId && 'grid-cols-[auto_1fr] sm:grid-rows-[auto_1fr]')}>
          {recipe.photoId && <Photo id={recipe.photoId} className="size-32 rounded-2xl sm:row-span-2 sm:h-44 sm:w-64" />}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {recipe.prepTimeMin != null && (
                <span className="flex items-center gap-1">
                  <Clock className="size-4" /> {t('recipes.prepTime', { value: recipe.prepTimeMin })}
                </span>
              )}
              <span className="flex items-center gap-1">
                <ChefHat className="size-4" /> {difficultyLabel(recipe.difficulty)}
              </span>
              <span>{t('recipes.detail.by', { name: users.get(recipe.createdBy) ?? '—' })}</span>
            </div>

            {(tags.length > 0 || diet) && (
              <ul className="flex flex-wrap gap-1.5" aria-label={t('recipes.tags.title')}>
                {tags.map((tag) => (
                  <li key={tag}>
                    <Link to="/recipes" search={isMeal(tag) ? { meal: tag } : { tags: [tag] }} className={tagLink}>
                      {tagLabel(tag)}
                    </Link>
                  </li>
                ))}
                {diet && (
                  <li>
                    <Link to="/recipes" search={{ diet }} className={tagLink}>
                      <Leaf className="size-3" /> {t(`recipes.diet.names.${diet}`)}
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className={cn('flex flex-wrap gap-2', recipe.photoId && 'col-span-2 sm:col-span-1 sm:col-start-2')}>
            <ProfileToggle
              active={favorite}
              onClick={() => void toggleInProfile(profile, 'favoriteRecipeIds', recipe.id)}
              icon={Star}
              label={favorite ? t('recipes.detail.favorite') : t('recipes.detail.addFavorite')}
              activeClass="text-carbs [&_svg]:fill-carbs"
            />
            <ProfileToggle
              active={excluded}
              onClick={() => {
                void toggleInProfile(profile, 'excludedRecipeIds', recipe.id)
                toast(excluded ? t('recipes.detail.unexcludedToast') : t('recipes.detail.excludedToast'))
              }}
              icon={Ban}
              label={excluded ? t('recipes.detail.excludedUndo') : t('recipes.detail.exclude')}
              activeClass="text-destructive"
            />
          </div>
        </div>

        <div className="space-y-5">
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">{t('recipes.ingredients')}</h2>
            <ul className="divide-y">
              {ingredientGroups(recipe).map(({ foodId, seasonings }) => (
                <li key={foodId} className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
                  <span className="text-sm font-medium">{foodLabel(foods.get(foodId)) ?? t('fallback.deletedFood')}</span>
                  {seasonings.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {seasonings.map((id) => (
                        <li key={id} className="rounded-full bg-carbs/15 px-2.5 py-0.5 text-xs">
                          {foodLabel(foods.get(id)) ?? t('fallback.deletedFood')}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
              {recipe.ingredientFoodIds.length === 0 && <li className="text-sm text-muted-foreground">{t('recipes.detail.noIngredients')}</li>}
            </ul>
          </section>

          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t('recipes.detail.variants')}</h2>
              {canEdit && (
                <Button size="sm" variant="secondary" nativeButton={false} render={<Link to="/recipes/$recipeId/variants/$variantId" params={{ recipeId, variantId: 'new' }} />}>
                  <Plus className="size-4" /> {t('recipes.detail.addVariant')}
                </Button>
              )}
            </div>
            {variants.length === 0 && (
              <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                {t('recipes.detail.noVariants')}
              </p>
            )}
            {variants.length > 0 && (
              <ul className="space-y-2">
                {variants.map((variant) => {
                  const totals = variantTotals(variant, foods)
                  const scores = variantGrades(variant, foods)
                  return (
                    <li key={variant.id}>
                      <Link
                        to="/recipes/$recipeId/variants/$variantId"
                        params={{ recipeId, variantId: variant.id }}
                        className="flex items-center gap-3 rounded-xl border bg-background p-3 hover:bg-muted active:bg-muted"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="font-medium">{variant.name}</div>
                          <MacroLine n={totals.perServing} />
                          <div className="text-xs text-muted-foreground">
                            {t('recipes.detail.perServing')} · {servings(variant.servings)} · {t('recipes.detail.gramsPerServing', { grams: Math.round(totals.gramsPerServing) })}
                          </div>
                        </div>
                        <GradeBadges grades={scores} />
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-5">
          {recipe.videoUrl && <RecipeVideo link={recipe.videoUrl} />}
          <RecipeSteps recipe={recipe} />
        </div>

        {canEdit && (
          <div className="lg:col-span-2">
            <ConfirmDelete
              title={t('recipes.detail.deleteTitle', { name: recipe.name })}
              description={t('recipes.detail.deleteDescription')}
              onConfirm={async () => {
                await deleteRecipe(recipe.id)
                await navigate({ to: '/recipes' })
              }}
              trigger={
                <Button variant="ghost" className="w-full text-destructive lg:w-auto">
                  <Trash2 className="size-4" /> {t('recipes.detail.delete')}
                </Button>
              }
            />
          </div>
        )}
      </main>
    </>
  )
}

type ProfileToggleProps = { active: boolean; onClick: () => void; icon: LucideIcon; label: string; activeClass: string }

function ProfileToggle({ active, onClick, icon: Icon, label, activeClass }: ProfileToggleProps) {
  return (
    <Button variant="outline" size="lg" aria-pressed={active} onClick={onClick} className={cn('text-xs text-muted-foreground sm:text-sm', active && activeClass)}>
      <Icon className="size-4" /> {label}
    </Button>
  )
}
