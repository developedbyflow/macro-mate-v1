import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MealItem } from '@/api/types'
import { Button } from '@/components/ui/button'
import { useFoodsById, useRecipesById, useVariantsById } from '@/hooks/use-data'
import { servings } from '@/lib/format'
import { entryName } from '@/lib/journal'
import { mealItemNutrients } from '@/lib/nutrition'
import { mainPortion } from '@/lib/portions'
import { MacroLine } from './nutrients'
import { NumberStepper } from './number-stepper'

/** The recipes and foods of a meal. Without `onChange` they are only shown. */
export function MealItems({ items, onChange }: { items: MealItem[]; onChange?: (items: MealItem[]) => void }) {
  const { t } = useTranslation()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const recipes = useRecipesById()

  const recipeName = (id: string) => recipes.get(id)?.name ?? t('fallback.recipe')
  const update = (id: string, change: Partial<MealItem>) => onChange?.(items.map((i) => (i.id === id ? { ...i, ...change } : i)))

  return (
    <ul className="divide-y">
      {items.map((item) => {
        const unit = mainPortion(foods.get(item.foodId ?? ''))?.grams
        return (
          <li key={item.id} className="space-y-2 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-sm font-medium">{entryName(item, foods, variants, recipeName)}</div>
                <MacroLine n={mealItemNutrients(item, foods, variants)} />
              </div>
              {onChange ? (
                <Button variant="ghost" size="icon-sm" aria-label={t('plans.editor.removeItem')} onClick={() => onChange(items.filter((i) => i.id !== item.id))}>
                  <X className="size-4" />
                </Button>
              ) : (
                <span className="text-sm font-medium tabular-nums">{item.kind === 'food' ? `${Math.round(item.grams ?? 0)} g` : servings(item.servings ?? 0)}</span>
              )}
            </div>
            {!onChange ? null : item.kind === 'food' ? (
              <NumberStepper
                value={item.grams ?? 100}
                onChange={(grams) => update(item.id, { grams })}
                step={unit ? Math.round(unit / 2) : 10}
                min={1}
                unit="g"
                size="sm"
                className="w-full"
                label={t('plans.editor.grams')}
              />
            ) : (
              <NumberStepper
                value={item.servings ?? 1}
                onChange={(value) => update(item.id, { servings: value })}
                step={0.5}
                min={0.5}
                max={20}
                unit={t('units.servings')}
                size="sm"
                className="w-full"
                label={t('units.servings')}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
