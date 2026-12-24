import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, ApiError } from '@/api/client'
import type { Food } from '@/api/types'
import { FoodForm } from '@/components/app/food-form'
import { PageHeader } from '@/components/app/page-header'
import { newId, saveBarcode, saveRow } from '@/db/mutations'
import { syncFully } from '@/db/sync'
import { useFoods } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { baseFoods } from '@/lib/base-foods'
import { errorText } from '@/lib/errors'
import { draftFromFood, foodFromDraft, translateDraft, type FoodDraft } from '@/lib/food-draft'
import { foodName } from '@/lib/food-name'

export const Route = createFileRoute('/_app/admin_/foods/$foodId')({
  component: AddToBasePage,
})

/** The admin checks a food from a kitchen, their own or someone else's. Saving adds a copy to the general base. */
function AddToBasePage() {
  const { t } = useTranslation()
  const { foodId } = Route.useParams()
  const navigate = useNavigate()
  const { history } = useRouter()
  const queryClient = useQueryClient()
  const ownerId = useOwnerId()
  const foods = useFoods()
  // The form starts from the first answer, so an old one must not be kept.
  const food = useQuery({ queryKey: ['admin', 'wanted-food', foodId], queryFn: () => api.wantedFood(foodId), gcTime: 0, retry: false, refetchOnWindowFocus: false })

  async function save(draft: FoodDraft) {
    const row = foodFromDraft(await translateDraft(draft))
    await saveRow('foods', { id: newId(), ...row }, ownerId, { base: true })
    await syncFully()
    toast.success(t('foods.new.addedToBase', { name: foodName(row) }))
    await queryClient.invalidateQueries({ queryKey: ['admin', 'demand'] })
    // To the list of demands or to the food, wherever the admin came from.
    if (history.canGoBack()) history.back()
    else await navigate({ to: '/admin', replace: true })
  }

  /** With the barcode on the food of the base, the one from the kitchen counts as already added. */
  async function openExisting(existing: Food, draft: FoodDraft) {
    if (await saveBarcode(existing, draft.barcode, ownerId)) {
      await syncFully()
      toast.success(t('foods.existing.barcodeSaved', { name: foodName(existing) }))
      await queryClient.invalidateQueries({ queryKey: ['admin', 'demand'] })
    }
    await navigate({ to: '/foods/$foodId', params: { foodId: existing.id }, replace: true })
  }

  return (
    <>
      <PageHeader title={food.data ? foodName(food.data) : t('admin.demand.promote')} back />
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-8 lg:mx-0 lg:max-w-none lg:px-8">
        {food.data ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{t('admin.demand.check')}</p>
            <FoodForm initial={draftFromFood(food.data)} submitLabel={t('admin.demand.promote')} onSubmit={save} existing={{ foods: baseFoods(foods), onChoose: openExisting }} />
          </>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {food.error instanceof ApiError && food.error.status === 404 ? t('admin.demand.gone') : food.error ? errorText(food.error) : t('admin.loading')}
          </p>
        )}
      </main>
    </>
  )
}
