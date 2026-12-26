import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { FoodForm } from '@/components/app/food-form'
import { draftFromFood, foodFromDraft, translateDraft, type FoodDraft } from '@/lib/food-draft'
import { PageHeader } from '@/components/app/page-header'
import { saveRow } from '@/db/mutations'
import { useCanEditFood, useFood, useFoods } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { foodName } from '@/lib/food-name'

export const Route = createFileRoute('/_app/foods/$foodId/edit')({
  component: EditFoodPage,
})

function EditFoodPage() {
  const { t } = useTranslation()
  const { foodId } = Route.useParams()
  const navigate = useNavigate()
  const { history } = useRouter()
  const ownerId = useOwnerId()
  const food = useFood(foodId)
  const others = useFoods().filter((other) => other.id !== foodId)
  const canEdit = useCanEditFood(food)

  async function save(draft: FoodDraft) {
    const inBase = food?.kitchenId == null
    await saveRow('foods', { id: foodId, ...foodFromDraft(inBase ? await translateDraft(draft) : draft) }, ownerId)
    toast.success(t('foods.edit.saved'))
    // Back to where it was opened from: the food's page or the list.
    if (history.canGoBack()) history.back()
    else await navigate({ to: '/foods/$foodId', params: { foodId }, replace: true })
  }

  return (
    <>
      <PageHeader title={food ? t('foods.edit.title', { name: foodName(food) }) : t('foods.edit.action')} back />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-8 lg:mx-0 lg:max-w-none lg:px-8">{food && (canEdit ? <FoodForm initial={draftFromFood(food)} submitLabel={t('common.save')} onSubmit={save} foods={others} /> : <p className="py-8 text-center text-sm text-muted-foreground">{t(food.kitchenId == null ? 'foods.edit.notAllowed' : 'profile.kitchen.readerNote')}</p>)}</main>
    </>
  )
}
