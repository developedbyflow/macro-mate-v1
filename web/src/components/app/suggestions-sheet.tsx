import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { JournalEntry } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useFoodsById, usePantryFoodIds, useProfile, useVariantsById } from '@/hooks/use-data'
import { useDesktop } from '@/hooks/use-desktop'
import { useDishes } from '@/hooks/use-dishes'
import { foodName } from '@/lib/food-name'
import { kcal, servings } from '@/lib/format'
import { mealLabel, sameMeal } from '@/lib/meals'
import type { Nutrients } from '@/lib/nutrition'
import { needFor, suggest, type Dish, type Suggestion } from '@/lib/suggestions'
import type { Target } from '@/lib/targets'
import { NativeSelect } from './native-select'
import { MacroLine } from './nutrients'

type Props = {
  target: Target
  eaten: Nutrients
  journal: JournalEntry[]
  meals: string[]
  /** The meals still to be eaten today. The first is chosen when the sheet opens. */
  mealsAhead: () => string[]
  onAdd: (meal: string, dish: Dish) => void
}

export function SuggestionsSheet({ open, onOpenChange, ...props }: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const desktop = useDesktop()
  return (
    <Drawer swipeDirection={desktop ? 'right' : 'down'} open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="data-[swipe-axis=y]:max-h-[88dvh] lg:w-[30rem]">{open && <Suggestions {...props} />}</DrawerContent>
    </Drawer>
  )
}

function Suggestions({ target, eaten, journal, meals, mealsAhead, onAdd }: Props) {
  const { t } = useTranslation()
  const { recipeVariants, meals: savedMeals } = useDishes()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const pantry = usePantryFoodIds()
  const profile = useProfile()
  const [ahead] = useState(mealsAhead)
  const [meal, setMeal] = useState(meals.find((label) => sameMeal(label, ahead[0])) ?? meals[0])

  const need = useMemo(() => needFor(meal, ahead, target, eaten), [meal, ahead, target, eaten])

  const suggestions = useMemo(() => {
    if (!need) return []
    const dishes: Dish[] = [
      ...recipeVariants.map(({ recipe, variant }) => ({ kind: 'variant' as const, recipe, variant, servings: 1 })),
      ...savedMeals.map((savedMeal) => ({ kind: 'meal' as const, meal: savedMeal })),
    ]
    return suggest(dishes, need, { foods, variants, pantry, favoriteRecipeIds: new Set(profile?.favoriteRecipeIds ?? []), journal })
  }, [recipeVariants, savedMeals, need, foods, variants, pantry, profile, journal])

  return (
    <>
      <DrawerHeader className="pb-2 text-left">
        <DrawerTitle>{t('today.suggest.title')}</DrawerTitle>
        <DrawerDescription>{need ? t('today.suggest.left', { kcal: kcal(target.kcal - eaten.kcal) }) : t('today.suggest.nothingLeft')}</DrawerDescription>
      </DrawerHeader>
      {need && (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-6">
          <label className="flex items-center gap-3">
            <span className="shrink-0 text-sm font-medium">{t('today.suggest.meal')}</span>
            <NativeSelect className="flex-1" value={meal} onChange={(e) => setMeal(e.target.value)}>
              {meals.map((label) => (
                <option key={label} value={label}>
                  {mealLabel(label)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <p className="text-sm text-muted-foreground">
            {need.proteinG
              ? t('today.suggest.needWithProtein', { kcal: kcal(need.kcal), protein: Math.round(need.proteinG) })
              : t('today.suggest.need', { kcal: kcal(need.kcal) })}
          </p>
          <ul className="space-y-2">
            {suggestions.map((suggestion) => (
              <SuggestionRow key={suggestion.dish.kind === 'variant' ? suggestion.dish.recipe.id : suggestion.dish.meal.id} suggestion={suggestion} onAdd={() => onAdd(meal, suggestion.dish)} />
            ))}
          </ul>
          {suggestions.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t('today.suggest.empty')}</p>}
        </div>
      )}
    </>
  )
}

function SuggestionRow({ suggestion: { dish, nutrients, missing }, onAdd }: { suggestion: Suggestion; onAdd: () => void }) {
  const { t } = useTranslation()
  const foods = useFoodsById()
  const text = (
    <>
      <div className="truncate font-medium">{dish.kind === 'variant' ? dish.recipe.name : dish.meal.name}</div>
      <div className="text-xs text-muted-foreground">{dish.kind === 'variant' ? `${dish.variant.name} · ${servings(dish.servings)}` : t('plans.savedMeals.one')}</div>
    </>
  )
  return (
    <li className="flex items-center gap-3 rounded-xl border bg-card p-3">
      <div className="min-w-0 flex-1 space-y-1">
        {dish.kind === 'variant' ? (
          <Link to="/recipes/$recipeId/variants/$variantId" params={{ recipeId: dish.recipe.id, variantId: dish.variant.id }} className="block">
            {text}
          </Link>
        ) : (
          <Link to="/plans/meals/$mealId" params={{ mealId: dish.meal.id }} className="block">
            {text}
          </Link>
        )}
        <MacroLine n={nutrients} />
        {missing && (
          <div className="truncate text-xs text-muted-foreground">
            {missing.length === 0 ? t('today.suggest.allInPantry') : t('today.suggest.missing', { foods: missing.map((id) => foodName(foods.get(id)) ?? t('fallback.deletedFood')).join(', ') })}
          </div>
        )}
      </div>
      <Button size="sm" onClick={onAdd}>
        <Plus className="size-4" /> {t('common.add')}
      </Button>
    </li>
  )
}
