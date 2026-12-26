import { ArrowLeftRight, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Food, VariantIngredient } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useExclusions, useFoods, useFoodsById, usePantryFoodIds } from '@/hooks/use-data'
import { useDesktop } from '@/hooks/use-desktop'
import { foodLabel } from '@/lib/food-state'
import { kcal } from '@/lib/format'
import { alternativesFor, foodGrades, forGrams } from '@/lib/nutrition'
import { mainPortion } from '@/lib/portions'
import { putInVariant, removeFromVariant, seasoningCategories, swapInVariant, variantGroups } from '@/lib/recipe-ingredients'
import { AddSeasoning } from './add-seasoning'
import { GradeBadges } from './badges'
import { ItemPicker } from './item-picker'
import { MacroLine } from './nutrients'
import { NumberStepper } from './number-stepper'

type Props = {
  ingredients: VariantIngredient[]
  onChange: (ingredients: VariantIngredient[]) => void
  canEdit?: boolean
  /** On the button that adds a food with its grams. */
  confirmLabel: string
}

/** The ingredients of a variant with their grams, each with what goes on it. */
export function IngredientsEditor({ ingredients, onChange, canEdit = true, confirmLabel }: Props) {
  const { t } = useTranslation()
  const foods = useFoodsById()
  const allFoods = useFoods()
  const exclusions = useExclusions()
  const pantry = usePantryFoodIds()
  const desktop = useDesktop()
  /** For an ingredient, or for what goes on one. */
  const [picking, setPicking] = useState<{ open: boolean; forFoodId?: string }>({ open: false })
  const [swapIndex, setSwapIndex] = useState<number | null>(null)

  const swapping = swapIndex !== null ? ingredients[swapIndex] : null
  const swapFood = swapping ? foods.get(swapping.foodId) : undefined
  const alternatives = swapFood && swapping ? alternativesFor(swapFood, swapping.grams, allFoods, exclusions, pantry) : []

  function setIngredient(index: number, ingredient: VariantIngredient) {
    onChange(ingredients.map((x, i) => (i === index ? ingredient : x)))
  }

  return (
    <>
      <ul className="divide-y rounded-2xl border bg-card">
        {variantGroups(ingredients).map(({ index, seasonings }) => {
          const ingredient = ingredients[index]
          const food = foods.get(ingredient.foodId)
          const portion = mainPortion(food)
          return (
            <li key={`${ingredient.foodId}-${index}`} className="space-y-2 p-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-sm font-medium">{foodLabel(food) ?? t('fallback.deletedFood')}</div>
                  {food && <div className="text-xs text-muted-foreground tabular-nums">{kcal(forGrams(food, ingredient.grams).kcal)} kcal</div>}
                </div>
                {!canEdit && <span className="text-sm font-medium tabular-nums">{Math.round(ingredient.grams)} g</span>}
                {canEdit && (
                  <>
                    <Button variant="ghost" size="icon-sm" aria-label={t('recipes.variant.swap')} disabled={!food} onClick={() => setSwapIndex(index)}>
                      <ArrowLeftRight className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={t('recipes.variant.remove')} onClick={() => onChange(removeFromVariant(ingredients, index))}>
                      <X className="size-4" />
                    </Button>
                  </>
                )}
              </div>
              {canEdit && <NumberStepper
                value={ingredient.grams}
                onChange={(grams) => setIngredient(index, { ...ingredient, grams })}
                step={portion ? Math.round(portion.grams / 2) : 10}
                min={1}
                unit="g"
                size="sm"
                className="w-full"
                label={t('recipes.variant.gramsOf', { food: foodLabel(food) ?? '' })}
              />}
              {seasonings.length > 0 && (
                <ul className="border-l-2 border-carbs/50 pl-3">
                  {seasonings.map((i) => (
                    <SeasoningRow
                      key={i}
                      ingredient={ingredients[i]}
                      food={foods.get(ingredients[i].foodId)}
                      canEdit={canEdit}
                      onChange={(grams) => setIngredient(i, { ...ingredients[i], grams })}
                      onRemove={() => onChange(removeFromVariant(ingredients, i))}
                    />
                  ))}
                </ul>
              )}
              {canEdit && food && ingredient.forFoodId == null && !seasoningCategories.has(food.category) && (
                <AddSeasoning food={foodLabel(food) ?? ''} onClick={() => setPicking({ open: true, forFoodId: food.id })} />
              )}
            </li>
          )
        })}
        {canEdit && <li>
          <button type="button" onClick={() => setPicking({ open: true })} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-primary">
            <Plus className="size-4" /> {t('recipes.addIngredient')}
          </button>
        </li>}
      </ul>

      <ItemPicker
        key={picking.forFoodId ?? ''}
        open={picking.open}
        onOpenChange={(open) => setPicking((p) => ({ ...p, open }))}
        title={picking.forFoodId ? t('recipes.addSeasoningFor', { food: foodLabel(foods.get(picking.forFoodId)) ?? '' }) : t('recipes.ingredient')}
        allowRecipes={false}
        seasoning={picking.forFoodId != null}
        added={new Map(ingredients.filter((x) => (x.forFoodId ?? null) === (picking.forFoodId ?? null)).map((x) => [x.foodId, x.grams]))}
        confirmLabel={confirmLabel}
        onPick={(picked) => picked.kind === 'food' && onChange(putInVariant(ingredients, picked.food.id, picked.grams, picking.forFoodId))}
      />

      <Drawer swipeDirection={desktop ? 'right' : 'down'} open={swapIndex !== null} onOpenChange={(open) => !open && setSwapIndex(null)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('recipes.variant.swapTitle', { food: swapFood?.name ?? '' })}</DrawerTitle>
            <DrawerDescription>{t('recipes.variant.swapDescription')}</DrawerDescription>
          </DrawerHeader>
          <div className="space-y-2 p-4">
            {alternatives.map(({ food, grams }) => (
              <button
                key={food.id}
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left active:bg-muted"
                onClick={() => {
                  if (swapIndex !== null) onChange(swapInVariant(ingredients, swapIndex, food.id, grams))
                  setSwapIndex(null)
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {foodLabel(food)} <span className="text-muted-foreground">· {grams} g</span>
                  </div>
                  <MacroLine n={forGrams(food, grams)} />
                </div>
                <GradeBadges grades={foodGrades(food)} />
              </button>
            ))}
            {alternatives.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t('recipes.variant.noAlternatives')}</p>}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}

type SeasoningRowProps = { ingredient: VariantIngredient; food: Food | undefined; canEdit: boolean; onChange: (grams: number) => void; onRemove: () => void }

function SeasoningRow({ ingredient, food, canEdit, onChange, onRemove }: SeasoningRowProps) {
  const { t } = useTranslation()
  const label = foodLabel(food) ?? t('fallback.deletedFood')
  return (
    <li className="flex items-center gap-2 py-1">
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-sm">{label}</div>
        {food && <div className="text-xs text-muted-foreground tabular-nums">{kcal(forGrams(food, ingredient.grams).kcal)} kcal</div>}
      </div>
      {!canEdit && <span className="text-sm font-medium tabular-nums">{Math.round(ingredient.grams)} g</span>}
      {canEdit && (
        <>
          <NumberStepper value={ingredient.grams} onChange={onChange} min={1} unit="g" size="sm" className="w-32" label={t('recipes.variant.gramsOf', { food: label })} />
          <Button variant="ghost" size="icon-sm" aria-label={`${t('recipes.variant.remove')} ${label}`} onClick={onRemove}>
            <X className="size-4" />
          </Button>
        </>
      )}
    </li>
  )
}
