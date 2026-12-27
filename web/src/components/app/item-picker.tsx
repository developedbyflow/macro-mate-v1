import { useNavigate } from '@tanstack/react-router'
import { Check, ChevronLeft, Refrigerator, ScanBarcode } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Food, Recipe, RecipeVariant, SavedMeal } from '@/api/types'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { useCanAddFood, useExclusions, useFoods, useFoodsById, usePantryFoodIds, useRecentFoodIds, useVariantsById } from '@/hooks/use-data'
import { useDesktop } from '@/hooks/use-desktop'
import { useDishes } from '@/hooks/use-dishes'
import { foodGrades, forGrams, isExcluded, mealTotals, scale, variantTotals } from '@/lib/nutrition'
import { seasoningCategories, seasoningGrams } from '@/lib/recipe-ingredients'
import { mainPortion, portionLabel, portionName, portionsOf } from '@/lib/portions'
import { search } from '@/lib/search'
import { categoryLabel } from '@/lib/categories'
import { grams as formatGrams, num } from '@/lib/format'
import { teaspoonGrams } from '@/lib/teaspoons'
import { cn } from '@/lib/utils'
import { SearchInput } from './search-input'
import { GradeBadges } from './badges'
import { FoodAmount } from './food-amount'
import { KitchenLabel } from './kitchen-label'
import { MealItems } from './meal-items'
import { MacroLine } from './nutrients'
import { NumberStepper } from './number-stepper'
import { Scanner } from './scanner'
import { foodName, foodSearchText } from '@/lib/food-name'
import { foodLabel, foodState } from '@/lib/food-state'

export type PickedItem =
  | { kind: 'food'; food: Food; grams: number }
  | { kind: 'variant'; recipe: Recipe; variant: RecipeVariant; servings: number }
  | { kind: 'meal'; meal: SavedMeal }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  onPick: (item: PickedItem) => void
  allowRecipes?: boolean
  confirmLabel?: string
  askQuantity?: boolean
  startScanning?: boolean
  /** Opens on the spices, oils and sauces, and starts from a small quantity. */
  seasoning?: boolean
  /** The foods already there, with their grams. When given, it stays open for the next one, until "Done". */
  added?: ReadonlyMap<string, number | undefined>
}

type Tab = 'seasonings' | 'all' | 'recent' | 'pantry' | 'recipes' | 'meals'

export function ItemPicker({ open, onOpenChange, title, onPick, allowRecipes = true, confirmLabel, askQuantity = true, startScanning = false, seasoning = false, added }: Props) {
  const { t } = useTranslation()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const foods = useFoods()
  const foodsById = useFoodsById()
  const exclusions = useExclusions()
  const dishes = useDishes()
  const variantsById = useVariantsById()
  const recent = useRecentFoodIds()
  const canAdd = useCanAddFood()

  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [tab, setTab] = useState<Tab>(seasoning ? 'seasonings' : 'recent')
  const [selected, setSelected] = useState<PickedItem | null>(null)
  const [scanning, setScanning] = useState(false)
  const [autoScanned, setAutoScanned] = useState(false)

  if (open && startScanning && !autoScanned) {
    setAutoScanned(true)
    setScanning(true)
  }
  if (!open && autoScanned) setAutoScanned(false)

  function reset() {
    setQuery('')
    setSelected(null)
    setTab(seasoning ? 'seasonings' : 'recent')
  }

  const effectiveTab: Tab = tab === 'recent' && recent.length === 0 ? 'all' : tab

  const visibleFoods = useMemo(() => foods.filter((f) => !isExcluded(f, exclusions)), [foods, exclusions])
  const pantry = usePantryFoodIds()

  const mealRows = useMemo(() => search(dishes.meals, query, (meal) => meal.name), [dishes.meals, query])

  const foodRows = useMemo(() => {
    if (query.trim()) return search(visibleFoods, query, foodSearchText)
    if (effectiveTab === 'recent') return recent.map((id) => foodsById.get(id)).filter((f): f is Food => !!f && !f.deletedAt && !isExcluded(f, exclusions))
    if (effectiveTab === 'seasonings') return visibleFoods.filter((f) => seasoningCategories.has(f.category))
    if (effectiveTab === 'pantry') return visibleFoods.filter((f) => pantry.has(f.id))
    return visibleFoods
  }, [query, effectiveTab, visibleFoods, recent, foodsById, exclusions, pantry])

  const filteredRecipes = useMemo(
    () => (query.trim() ? search(dishes.recipeVariants, query, (r) => `${r.recipe.name} ${r.variant.name}`) : dishes.recipeVariants),
    [dishes.recipeVariants, query],
  )

  const showMeals = allowRecipes && (effectiveTab === 'meals' || query.trim().length > 0)
  const showRecipes = allowRecipes && (effectiveTab === 'recipes' || query.trim().length > 0)

  const startingGrams = (food: Food) => added?.get(food.id) ?? (seasoning || teaspoonGrams(food) ? seasoningGrams(food) : (mainPortion(food)?.grams ?? 100))

  function onDetected(code: string) {
    setScanning(false)
    const food = foods.find((f) => f.barcode === code)
    if (food) {
      // Without a quantity, picking it again takes it off.
      if (askQuantity || !added?.has(food.id)) choose({ kind: 'food', food, grams: startingGrams(food) })
    } else
      toast(t('foods.picker.notInDatabase'), {
        action: canAdd && { label: t('foods.picker.addIt'), onClick: () => void navigate({ to: '/foods/new', search: { barcode: code } }) },
      })
  }

  function confirm(item: PickedItem | null = selected) {
    if (!item) return
    onPick(item)
    if (added) {
      setSelected(null)
      // The next search is typed over this one.
      if (query.trim()) requestAnimationFrame(() => searchInput.current?.select())
      return
    }
    onOpenChange(false)
    reset()
  }

  function choose(item: PickedItem) {
    if (askQuantity) setSelected(item)
    else confirm(item)
  }

  const tabs: { key: Tab; label: string }[] = [
    ...(seasoning ? [{ key: 'seasonings' as const, label: t('foods.picker.seasonings') }] : []),
    { key: 'recent', label: t('foods.picker.recent') },
    { key: 'pantry', label: t('foods.pantry.title') },
    { key: 'all', label: t('foods.picker.all') },
    ...(allowRecipes
      ? [
          { key: 'recipes' as const, label: t('nav.recipes') },
          { key: 'meals' as const, label: t('plans.savedMeals.tab') },
        ]
      : []),
  ]

  return (
    <>
      <Drawer
        swipeDirection={desktop ? 'right' : 'down'}
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next)
          if (!next) reset()
        }}
      >
        <DrawerContent className="data-[swipe-axis=y]:h-[88dvh] lg:w-[30rem]">
          <DrawerHeader className="pb-2">
            <DrawerTitle className="flex items-center gap-1 text-left">
              {selected && (
                <Button variant="ghost" size="icon-sm" aria-label={t('foods.picker.backToList')} onClick={() => setSelected(null)}>
                  <ChevronLeft className="size-5" />
                </Button>
              )}
              {selected ? pickedTitle(selected) : title}
            </DrawerTitle>
          </DrawerHeader>

          {selected ? (
            <SelectedItem small={seasoning} selected={selected} onChange={setSelected} onConfirm={() => confirm()} confirmLabel={confirmLabel ?? t('common.add')} />
          ) : (
            <>
              <div className="flex gap-2 px-4 pb-2">
                <SearchInput ref={searchInput} value={query} onChange={setQuery} placeholder={allowRecipes ? t('foods.picker.search') : t('foods.list.search')} className="flex-1" />
                <Button variant="outline" size="icon-lg" className="size-10" aria-label={t('foods.scanBarcode')} onClick={() => setScanning(true)}>
                  <ScanBarcode className="size-5" />
                </Button>
              </div>
              {!query.trim() && (
                <div className="flex gap-1.5 px-4 pb-2">
                  {tabs.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setTab(option.key)}
                      className={cn(
                        'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                        effectiveTab === option.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
                {showMeals && mealRows.length > 0 && (
                  <section>
                    {query.trim() && <h3 className="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase">{t('plans.savedMeals.title')}</h3>}
                    {mealRows.map((meal) => (
                      <button
                        key={meal.id}
                        type="button"
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left active:bg-muted"
                        onClick={() => choose({ kind: 'meal', meal })}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{meal.name}</div>
                          <MacroLine n={mealTotals(meal.items, foodsById, variantsById)} />
                        </div>
                        <span className="text-[11px] text-muted-foreground">{t('plans.savedMeals.itemCount', { count: meal.items.length })}</span>
                      </button>
                    ))}
                  </section>
                )}
                {showRecipes && filteredRecipes.length > 0 && (
                  <section>
                    {query.trim() && <h3 className="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase">{t('nav.recipes')}</h3>}
                    {filteredRecipes.map(({ recipe, variant, perServing }) => (
                      <button
                        key={variant.id}
                        type="button"
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left active:bg-muted"
                        onClick={() => choose({ kind: 'variant', recipe, variant, servings: 1 })}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {recipe.name} <span className="text-muted-foreground">· {variant.name}</span>
                          </div>
                          <MacroLine n={perServing} />
                        </div>
                        <span className="text-[11px] text-muted-foreground">{t('foods.picker.perServing')}</span>
                      </button>
                    ))}
                  </section>
                )}
                {effectiveTab === 'meals' && !query.trim() ? (
                  mealRows.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('plans.savedMeals.empty')}</p>
                ) : effectiveTab !== 'recipes' || query.trim() ? (
                  <section>
                    {query.trim() && ((showRecipes && filteredRecipes.length > 0) || (showMeals && mealRows.length > 0)) && (
                      <h3 className="px-2 pt-3 pb-1 text-xs font-semibold text-muted-foreground uppercase">{t('nav.foods')}</h3>
                    )}
                    {foodRows.map((food) => (
                      <button
                        key={food.id}
                        type="button"
                        aria-pressed={added && added.has(food.id)}
                        className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left active:bg-muted', food.kitchenId != null && 'bg-primary/10')}
                        onClick={() => choose({ kind: 'food', food, grams: startingGrams(food) })}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 truncate text-sm font-medium">
                            {pantry.has(food.id) && <Refrigerator className="size-3.5 shrink-0 text-primary" />}
                            <span className="truncate">{foodName(food)}</span>
                            {food.brand && <span className="truncate text-muted-foreground">· {food.brand}</span>}
                            <KitchenLabel food={food} />
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {foodState(food) && `${foodState(food)} · `}
                            {Math.round(food.kcal)} kcal / 100 g · {categoryLabel(food.category)}
                          </div>
                        </div>
                        <GradeBadges grades={foodGrades(food)} />
                        {added && <Check className={cn('size-5 shrink-0 text-primary', !added.has(food.id) && 'invisible')} />}
                      </button>
                    ))}
                    {foodRows.length === 0 && (
                      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {effectiveTab === 'pantry' && !query ? t('foods.picker.pantryEmpty') : t('foods.picker.nothingFound')}
                      </p>
                    )}
                  </section>
                ) : (
                  filteredRecipes.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('foods.picker.noRecipes')}</p>
                )}
              </div>
              {added && (
                <div className="pb-safe border-t">
                  <div className="p-3">
                    <Button size="lg" className="h-12 w-full text-base" onClick={() => onOpenChange(false)}>
                      {added.size > 0 ? t('foods.picker.doneCount', { count: added.size }) : t('foods.picker.done')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>
      {scanning && <Scanner onDetected={onDetected} onClose={() => setScanning(false)} />}
    </>
  )
}

function pickedTitle(picked: PickedItem) {
  switch (picked.kind) {
    case 'food':
      return foodLabel(picked.food)
    case 'variant':
      return picked.recipe.name
    case 'meal':
      return picked.meal.name
  }
}

function SelectedItem({
  small,
  selected,
  onChange,
  onConfirm,
  confirmLabel,
}: {
  /** A seasoning, changed gram by gram. */
  small: boolean
  selected: PickedItem
  onChange: (item: PickedItem) => void
  onConfirm: () => void
  confirmLabel: string
}) {
  const { t } = useTranslation()
  const foodsById = useFoodsById()
  const variantsById = useVariantsById()
  const [portionIndex, setPortionIndex] = useState(0)

  if (selected.kind === 'food') {
    const { food, grams } = selected
    // The buttons of the stepper are enough for teaspoons.
    const portions = teaspoonGrams(food) ? [] : portionsOf(food)
    const portion = portions[portionIndex]
    const chips = portions.length > 1 || (portion && portionName(portion))
    return (
      <div className="flex flex-1 flex-col gap-5 px-4 pt-2 pb-6">
        <div className="flex items-center gap-2">
          <GradeBadges grades={foodGrades(food)} />
          <span className="text-xs text-muted-foreground">{categoryLabel(food.category)}</span>
        </div>
        <div className="space-y-2">
          <span className="block text-sm font-medium">{t('foods.picker.quantity')}</span>
          <FoodAmount food={food} grams={grams} onChange={(g) => onChange({ ...selected, grams: g })} step={small ? 1 : 10} className="w-full" label={t('foods.grams')} />
          {chips && (
            <div className="flex flex-wrap gap-1.5">
              {portions.map((p, index) => (
                <button
                  key={index}
                  type="button"
                  aria-pressed={index === portionIndex}
                  onClick={() => {
                    setPortionIndex(index)
                    onChange({ ...selected, grams: p.grams })
                  }}
                  className={cn(
                    'max-w-full truncate rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    index === portionIndex ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  {portionLabel(p, 1, food.category)} · {formatGrams(p.grams)}
                </button>
              ))}
            </div>
          )}
          {portion && (
            <div className="flex gap-2">
              {[0.5, 1, 2, 3].map((count) => (
                <Button key={count} variant="outline" size="sm" className="flex-1" onClick={() => onChange({ ...selected, grams: Math.round(portion.grams * count) })}>
                  {chips ? `${num(count)} ×` : portionLabel(portion, count, food.category)}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-xl bg-muted/60 p-3">
          <MacroLine n={forGrams(food, grams)} className="text-sm" />
        </div>
        <Button size="lg" className="mt-auto h-12 text-base" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    )
  }

  if (selected.kind === 'meal') {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-5 px-4 pt-2 pb-6">
        <div className="min-h-0 overflow-y-auto rounded-xl border">
          <MealItems items={selected.meal.items} />
        </div>
        <div className="rounded-xl bg-muted/60 p-3">
          <MacroLine n={mealTotals(selected.meal.items, foodsById, variantsById)} className="text-sm" />
        </div>
        <Button size="lg" className="mt-auto h-12 text-base" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    )
  }

  const { variant, servings } = selected
  const totals = variantTotals(variant, foodsById)
  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-2 pb-6">
      <p className="text-sm text-muted-foreground">
        {t('foods.picker.variantServings', { variant: variant.name, count: variant.servings, value: num(variant.servings) })}
      </p>
      <div className="space-y-2">
        <span className="block text-sm font-medium">{t('foods.picker.servings')}</span>
        <NumberStepper value={servings} onChange={(s) => onChange({ ...selected, servings: s })} step={0.5} min={0.5} max={20} className="w-full" label={t('units.servings')} />
      </div>
      <div className="rounded-xl bg-muted/60 p-3">
        <MacroLine n={scale(totals.perServing, servings)} className="text-sm" />
      </div>
      <Button size="lg" className="mt-auto h-12 text-base" onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </div>
  )
}
