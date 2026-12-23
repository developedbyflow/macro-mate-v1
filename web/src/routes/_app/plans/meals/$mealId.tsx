import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SavedMeal } from '@/api/types'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { ItemPicker } from '@/components/app/item-picker'
import { MealItems } from '@/components/app/meal-items'
import { NutrientTable } from '@/components/app/nutrients'
import { PageHeader } from '@/components/app/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { deleteRow, saveRow } from '@/db/mutations'
import { useCanEditKitchen, useFoodsById, useSavedMeal, useVariantsById } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { kcal } from '@/lib/format'
import { pickedToMealItems } from '@/lib/journal'
import { mealTotals } from '@/lib/nutrition'

export const Route = createFileRoute('/_app/plans/meals/$mealId')({
  component: SavedMealPage,
})

function SavedMealPage() {
  const { t } = useTranslation()
  const { mealId } = Route.useParams()
  const meal = useSavedMeal(mealId)
  if (!meal) return <PageHeader title={t('plans.savedMeals.one')} back />
  if (meal.deletedAt) {
    return (
      <>
        <PageHeader title={meal.name} back />
        <p className="p-8 text-center text-sm text-muted-foreground">{t('plans.savedMeals.deleted')}</p>
      </>
    )
  }
  return <SavedMealEditor meal={meal} />
}

function SavedMealEditor({ meal }: { meal: SavedMeal }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ownerId = useOwnerId()
  const canEdit = useCanEditKitchen()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const [name, setName] = useState(meal.name)
  const [picking, setPicking] = useState(false)
  const totals = mealTotals(meal.items, foods, variants)

  function save(next: Partial<SavedMeal>) {
    return saveRow('savedMeals', { ...meal, ...next }, ownerId)
  }

  return (
    <>
      <PageHeader title={meal.name} subtitle={`${kcal(totals.kcal)} kcal`} back />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-8 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 lg:px-8">
        <div className="space-y-4">
          {canEdit && (
            <Input
              aria-label={t('plans.savedMeals.nameLabel')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() && name !== meal.name && void save({ name: name.trim() })}
              className="h-11 text-base font-semibold"
            />
          )}
          <NutrientTable n={totals} caption={t('plans.savedMeals.wholeMeal')} />
        </div>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border bg-card">
            <MealItems items={meal.items} onChange={canEdit ? (items) => void save({ items }) : undefined} />
            {canEdit && (
              <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-primary active:bg-muted [ul:not(:empty)+&]:border-t">
                <Plus className="size-4" /> {t('plans.editor.addItem')}
              </button>
            )}
          </section>

          {canEdit && (
            <>
              <p className="text-xs text-muted-foreground">{t('plans.savedMeals.copyNote')}</p>
              <ConfirmDelete
                title={t('plans.editor.deleteTitle', { name: meal.name })}
                description={t('plans.savedMeals.deleteDescription')}
                onConfirm={async () => {
                  await deleteRow('savedMeals', meal.id)
                  await navigate({ to: '/plans' })
                }}
                trigger={
                  <Button variant="ghost" className="w-full text-destructive">
                    <Trash2 className="size-4" /> {t('plans.savedMeals.delete')}
                  </Button>
                }
              />
            </>
          )}
        </div>
      </main>

      <ItemPicker
        open={picking}
        onOpenChange={setPicking}
        title={t('plans.editor.addTo', { meal: meal.name })}
        confirmLabel={t('plans.editor.putInMeal')}
        onPick={(picked) => void save({ items: [...meal.items, ...pickedToMealItems(picked)] })}
      />
    </>
  )
}
