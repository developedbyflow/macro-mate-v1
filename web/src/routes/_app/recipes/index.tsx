import { createFileRoute, Link } from '@tanstack/react-router'
import { ChefHat, Clock, Globe, Leaf, Pencil, Plus, Sparkles, Star, Trash2, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Recipe } from '@/api/types'
import { GradeBadges } from '@/components/app/badges'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { Chip, FilterSelect } from '@/components/app/filters'
import { PageHeader } from '@/components/app/page-header'
import { Photo } from '@/components/app/photo'
import { RowMenu } from '@/components/app/row-menu'
import { SearchInput } from '@/components/app/search-input'
import { dietOf, diets, groupOf, isDiet, suitsDiet, tagGroups, tagLabel, tagsOf, type Diet } from '@/lib/recipe-tags'
import { difficultyLabel } from '@/lib/recipes'
import { Button } from '@/components/ui/button'
import { deleteRecipe } from '@/db/mutations'
import { useCanEditKitchen, useExclusions, useFoodsById, useProfile, useRecipes, useVariants } from '@/hooks/use-data'
import { useDesktop } from '@/hooks/use-desktop'
import { kcal } from '@/lib/format'
import { variantGrades, variantTotals } from '@/lib/nutrition'
import { toggleInProfile } from '@/lib/profile'
import { search } from '@/lib/search'
import { cn } from '@/lib/utils'

type ListSearch = { q?: string; favorites?: 1; meal?: string; cuisine?: string; diet?: Diet; tags?: string[] }

const oneOf = (codes: readonly string[], value: unknown) => codes.find((code) => code === value)

export const Route = createFileRoute('/_app/recipes/')({
  /** In the address, so the list is as it was when you come back from a recipe. */
  validateSearch: (search: Record<string, unknown>): ListSearch => ({
    // The router reads a search made only of digits as a number.
    q: typeof search.q === 'string' || typeof search.q === 'number' ? String(search.q) || undefined : undefined,
    favorites: search.favorites ? 1 : undefined,
    meal: oneOf(tagGroups.meal, search.meal),
    cuisine: oneOf(tagGroups.cuisine, search.cuisine),
    diet: isDiet(search.diet) ? search.diet : undefined,
    tags: Array.isArray(search.tags) && search.tags.length > 0 ? search.tags.map(String) : undefined,
  }),
  component: RecipesPage,
})

/** Over the photo, so it needs its own background. */
const cardButton = 'flex size-9 items-center justify-center rounded-full bg-background/80 text-foreground/80 backdrop-blur-sm transition-colors lg:size-8'

function RecipesPage() {
  const { t } = useTranslation()
  const canEdit = useCanEditKitchen()
  const recipes = useRecipes()
  const variants = useVariants()
  const foods = useFoodsById()
  const profile = useProfile()
  const exclusions = useExclusions()
  const desktop = useDesktop()
  const navigate = Route.useNavigate()
  const { q, favorites: onlyFavorites, meal, cuisine, diet, tags: chosenTags } = Route.useSearch()
  // Typing doesn't wait for the address to change.
  const [query, setQuery] = useState(q ?? '')
  const [deleting, setDeleting] = useState<{ recipe: Recipe; open: boolean } | null>(null)

  function change(changes: ListSearch) {
    void navigate({ search: (current) => ({ ...current, ...changes }), replace: true, resetScroll: false })
  }

  const favorites = useMemo(() => new Set(profile?.favoriteRecipeIds ?? []), [profile])
  const excludedRecipes = useMemo(() => new Set(profile?.excludedRecipeIds ?? []), [profile])

  const all = useMemo(
    () =>
      recipes
        .filter((r) => !excludedRecipes.has(r.id) && !r.ingredientFoodIds.some((id) => exclusions.foodIds.has(id) || exclusions.categories.has(foods.get(id)?.category ?? '')))
        .map((recipe) => {
          const own = variants.filter((v) => v.recipeId === recipe.id)
          return { recipe, own, tags: tagsOf(recipe), diet: dietOf(recipe, own, foods) }
        }),
    [recipes, variants, foods, exclusions, excludedRecipes],
  )

  /** Only what some recipe has, and what is chosen now, so it can always be taken off. */
  const options = useMemo(() => {
    const used = new Set([...all.flatMap((r) => r.tags), ...(chosenTags ?? []), meal, cuisine])
    return {
      meals: tagGroups.meal.filter((tag) => used.has(tag)),
      cuisines: tagGroups.cuisine.filter((tag) => used.has(tag)),
      diets: diets.filter((d) => d === diet || all.some((r) => suitsDiet(r.diet, d))),
      others: tagsOf({ tags: [...used].filter((tag) => tag != null && groupOf(tag) === 'other') as string[] }),
    }
  }, [all, chosenTags, meal, cuisine, diet])

  const rows = useMemo(() => {
    const wanted = [meal, cuisine, ...(chosenTags ?? [])].filter((tag) => tag != null)
    const visible = all.filter((r) => (!onlyFavorites || favorites.has(r.recipe.id)) && wanted.every((tag) => r.tags.includes(tag)) && (!diet || suitsDiet(r.diet, diet)))
    return search(visible, query, (r) => r.recipe.name).map(({ recipe, own, tags, diet }) => {
      const perServing = own.map((v) => variantTotals(v, foods).perServing.kcal)
      const scores = own[0] ? variantGrades(own[0], foods) : null
      return { recipe, tags, diet, count: own.length, min: Math.min(...perServing), max: Math.max(...perServing), scores }
    })
  }, [all, foods, favorites, onlyFavorites, meal, cuisine, diet, chosenTags, query])

  function toggleTag(tag: string) {
    const next = chosenTags?.includes(tag) ? chosenTags.filter((x) => x !== tag) : [...(chosenTags ?? []), tag]
    change({ tags: next.length > 0 ? next : undefined })
  }

  return (
    <>
      <PageHeader
        title={t('nav.recipes')}
        actions={
          canEdit && (
            <Button size="sm" variant="secondary" nativeButton={false} render={<Link to="/recipes/generate" />}>
              <Sparkles className="size-4" /> {t('recipes.list.generate')}
            </Button>
          )
        }
      />
      <div className="mx-auto flex max-w-2xl gap-2 px-4 pt-3 lg:mx-0 lg:max-w-none lg:px-8">
        <SearchInput
          value={query}
          onChange={(text) => {
            setQuery(text)
            change({ q: text || undefined })
          }}
          placeholder={t('recipes.list.search')}
          className="flex-1"
        />
        <Button
          variant="outline"
          className={cn('size-10', onlyFavorites && 'border-carbs text-carbs')}
          aria-pressed={!!onlyFavorites}
          aria-label={t('recipes.list.onlyFavorites')}
          onClick={() => change({ favorites: onlyFavorites ? undefined : 1 })}
        >
          <Star className={cn('size-4', onlyFavorites && 'fill-carbs')} />
        </Button>
        {canEdit && (
          <Button className="h-10" nativeButton={false} render={<Link to="/recipes/new" />}>
            <Plus className="size-4" /> {t('recipes.list.new')}
          </Button>
        )}
      </div>
      {(options.meals.length > 0 || options.cuisines.length > 0 || options.diets.length > 0 || options.others.length > 0) && (
        <div className="mx-auto max-w-2xl pt-2 lg:mx-0 lg:max-w-none">
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-4 lg:flex-wrap lg:px-8">
            {options.meals.length > 0 && (
              <FilterSelect
                icon={Utensils}
                label={t('recipes.tags.groups.meal')}
                all={t('recipes.tags.all.meal')}
                options={options.meals.map((value) => ({ value, label: tagLabel(value) }))}
                value={meal}
                onChange={(meal) => change({ meal })}
              />
            )}
            {options.cuisines.length > 0 && (
              <FilterSelect
                icon={Globe}
                label={t('recipes.tags.groups.cuisine')}
                all={t('recipes.tags.all.cuisine')}
                options={options.cuisines.map((value) => ({ value, label: tagLabel(value) }))}
                value={cuisine}
                onChange={(cuisine) => change({ cuisine })}
              />
            )}
            {options.diets.length > 0 && (
              <FilterSelect
                icon={Leaf}
                label={t('recipes.diet.label')}
                all={t('recipes.diet.all')}
                options={options.diets.map((value) => ({ value, label: t(`recipes.diet.names.${value}`) }))}
                value={diet}
                onChange={(diet) => change({ diet })}
              />
            )}
            {options.others.map((tag) => (
              <Chip key={tag} active={!!chosenTags?.includes(tag)} onClick={() => toggleTag(tag)}>
                {tagLabel(tag)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <main className="mx-auto grid max-w-2xl gap-3 px-4 pt-3 sm:grid-cols-2 lg:mx-0 lg:max-w-none lg:grid-cols-3 lg:gap-4 lg:px-8 lg:pb-8 xl:grid-cols-4 2xl:grid-cols-5">
        {rows.map(({ recipe, tags, diet, count, min, max, scores }) => (
          <article key={recipe.id} className="relative">
            <Link to="/recipes/$recipeId" params={{ recipeId: recipe.id }} className="block h-full overflow-hidden rounded-2xl border bg-card shadow-xs transition-colors hover:bg-muted/60 active:bg-muted">
              <Photo id={recipe.photoId} className="aspect-[16/9] w-full" fallback={<ChefHat className="size-8 opacity-30" />} />
              <div className="space-y-1.5 p-3">
                <h2 className="leading-tight font-semibold">{recipe.name}</h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {recipe.prepTimeMin != null && (
                    <span className="flex items-center gap-1">
                      <Clock className="size-3.5" /> {t('recipes.prepTime', { value: recipe.prepTimeMin })}
                    </span>
                  )}
                  <span>{difficultyLabel(recipe.difficulty)}</span>
                  <span>
                    {count === 0 ? t('recipes.list.noVariants') : count === 1 ? t('recipes.list.kcalPerServing', { kcal: kcal(min) }) : t('recipes.list.kcalRangePerServing', { min: kcal(min), max: kcal(max) })}
                  </span>
                </div>
                {(tags.length > 0 || diet) && <p className="text-xs text-muted-foreground">{[...tags.map(tagLabel), ...(diet ? [t(`recipes.diet.names.${diet}`)] : [])].join(' · ')}</p>}
                {scores && (
                  <div className="flex gap-1">
                    <GradeBadges grades={scores} />
                  </div>
                )}
              </div>
            </Link>
            <div className="absolute top-2 right-2 flex gap-1">
              <button
                type="button"
                aria-pressed={favorites.has(recipe.id)}
                aria-label={`${t(favorites.has(recipe.id) ? 'recipes.detail.removeFavorite' : 'recipes.detail.addFavorite')}: ${recipe.name}`}
                title={t(favorites.has(recipe.id) ? 'recipes.detail.removeFavorite' : 'recipes.detail.addFavorite')}
                onClick={() => void toggleInProfile(profile, 'favoriteRecipeIds', recipe.id)}
                className={cn(cardButton, 'hover:text-carbs', favorites.has(recipe.id) && 'text-carbs')}
              >
                <Star className={cn('size-4', favorites.has(recipe.id) && 'fill-carbs')} />
              </button>
              {canEdit && desktop && (
                <>
                  <Link to="/recipes/$recipeId/edit" params={{ recipeId: recipe.id }} aria-label={t('common.editNamed', { name: recipe.name })} title={t('common.edit')} className={cn(cardButton, 'hover:text-foreground')}>
                    <Pencil className="size-4" />
                  </Link>
                  <button
                    type="button"
                    aria-label={t('common.deleteNamed', { name: recipe.name })}
                    title={t('common.delete')}
                    onClick={() => setDeleting({ recipe, open: true })}
                    className={cn(cardButton, 'hover:text-destructive')}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              )}
              {canEdit && !desktop && (
                <RowMenu
                  name={recipe.name}
                  editLink={<Link to="/recipes/$recipeId/edit" params={{ recipeId: recipe.id }} />}
                  onDelete={() => setDeleting({ recipe, open: true })}
                  className={cardButton}
                />
              )}
            </div>
          </article>
        ))}
        {rows.length === 0 && (
          <div className="col-span-full px-6 py-16 text-center text-sm text-muted-foreground">
            {recipes.length === 0 ? t('recipes.list.empty') : t('recipes.list.noResults')}
          </div>
        )}
      </main>
      {deleting && (
        <ConfirmDelete
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={t('recipes.detail.deleteTitle', { name: deleting.recipe.name })}
          description={t('recipes.detail.deleteDescription')}
          onConfirm={async () => {
            await deleteRecipe(deleting.recipe.id)
            toast.success(t('common.deleted', { name: deleting.recipe.name }))
          }}
        />
      )}
    </>
  )
}
