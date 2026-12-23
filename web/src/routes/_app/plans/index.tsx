import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Bookmark, CalendarRange, ChevronRight, Copy, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { MealPlan } from '@/api/types'
import { MacroLine } from '@/components/app/nutrients'
import { PageHeader } from '@/components/app/page-header'
import { Button } from '@/components/ui/button'
import { newId, saveRow } from '@/db/mutations'
import { useCanEditKitchen, useFoodsById, useMealPlans, useSavedMeals, useUsersById, useVariantsById } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { defaultMeals } from '@/lib/meals'
import { mealTotals, planTotals } from '@/lib/nutrition'

export const Route = createFileRoute('/_app/plans/')({
  component: PlansPage,
})

function PlansPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ownerId = useOwnerId()
  const canEdit = useCanEditKitchen()
  const plans = useMealPlans()
  const savedMeals = useSavedMeals()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const users = useUsersById()

  async function create() {
    const id = newId()
    await saveRow(
      'mealPlans',
      { id, name: t('plans.list.defaultName', { letter: String.fromCharCode(65 + (plans.length % 26)) }), meals: defaultMeals(3).map((label) => ({ id: newId(), label, items: [] })) },
      ownerId,
    )
    await navigate({ to: '/plans/$planId', params: { planId: id } })
  }

  async function createMeal() {
    const id = newId()
    await saveRow('savedMeals', { id, name: t('plans.savedMeals.defaultName'), items: [] }, ownerId)
    await navigate({ to: '/plans/meals/$mealId', params: { mealId: id } })
  }

  async function duplicate(plan: MealPlan) {
    const id = newId()
    await saveRow(
      'mealPlans',
      {
        id,
        name: t('plans.list.copyName', { name: plan.name }),
        meals: plan.meals.map((m) => ({ ...m, id: newId(), items: m.items.map((i) => ({ ...i, id: newId() })) })),
      },
      ownerId,
    )
    toast.success(t('plans.list.copied'))
  }

  return (
    <>
      <PageHeader
        title={t('plans.list.title')}
        actions={
          canEdit && (
            <Button size="sm" onClick={() => void create()}>
              <Plus className="size-4" /> {t('plans.list.newPlan')}
            </Button>
          )
        }
      />
      <main className="mx-auto max-w-2xl space-y-2 px-4 pt-4 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:px-8 lg:pb-8 xl:grid-cols-3 2xl:grid-cols-4">
        {plans.map((plan) => {
          const { total } = planTotals(plan, foods, variants)
          return (
            <div key={plan.id} className="flex items-center gap-2 rounded-2xl border bg-card p-1 pr-2">
              <Link to="/plans/$planId" params={{ planId: plan.id }} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 transition-colors hover:bg-muted active:bg-muted">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <CalendarRange className="size-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="truncate font-semibold">{plan.name}</div>
                  <MacroLine n={total} />
                  <div className="text-xs text-muted-foreground">
                    {t('plans.list.mealsBy', { count: plan.meals.length, author: users.get(plan.createdBy) ?? '—' })}
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
              {canEdit && (
                <Button variant="ghost" size="icon" aria-label={t('plans.list.copyLabel', { name: plan.name })} onClick={() => void duplicate(plan)}>
                  <Copy className="size-4" />
                </Button>
              )}
            </div>
          )
        })}
        {plans.length === 0 && (
          <div className="col-span-full px-6 py-16 text-center text-sm text-muted-foreground">
            {t('plans.list.empty')}
          </div>
        )}
      </main>
      {(canEdit || savedMeals.length > 0) && (
        <section className="mx-auto max-w-2xl space-y-2 px-4 pt-8 pb-4 lg:mx-0 lg:max-w-none lg:px-8 lg:pb-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('plans.savedMeals.title')}</h2>
            {canEdit && (
              <Button size="sm" variant="secondary" onClick={() => void createMeal()}>
                <Plus className="size-4" /> {t('plans.savedMeals.new')}
              </Button>
            )}
          </div>
          {savedMeals.length === 0 && <p className="text-sm text-muted-foreground">{t('plans.savedMeals.empty')}</p>}
          <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3 2xl:grid-cols-4">
            {savedMeals.map((meal) => (
              <Link key={meal.id} to="/plans/meals/$mealId" params={{ mealId: meal.id }} className="flex items-center gap-3 rounded-2xl border bg-card p-3 transition-colors hover:bg-muted active:bg-muted">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <Bookmark className="size-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="truncate font-semibold">{meal.name}</div>
                  <MacroLine n={mealTotals(meal.items, foods, variants)} />
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
