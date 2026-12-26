import { useMutation } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { BadgeCheck, Ban, Flag, Heart, Pencil, Refrigerator, Trash2, Users, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { GlycemicBadge, ProteinBadge, VolumeBadge } from '@/components/app/badges'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { NumberStepper } from '@/components/app/number-stepper'
import { NutrientTable } from '@/components/app/nutrients'
import { PageHeader } from '@/components/app/page-header'
import { Photo } from '@/components/app/photo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/api/client'
import { useOnline } from '@/hooks/use-online'
import { errorText } from '@/lib/errors'
import { deleteRow } from '@/db/mutations'
import { syncFully } from '@/db/sync'
import type { Food } from '@/api/types'
import { useCanEditFood, useCanEditKitchen, useFood, useFoods, useMe, usePantryFoodIds, useProfile, useUsersById } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { isInBase } from '@/lib/base-foods'
import { categoryLabel } from '@/lib/categories'
import { countryName } from '@/lib/countries'
import { grams, num } from '@/lib/format'
import { foodGrades, forGrams } from '@/lib/nutrition'
import { togglePantry } from '@/lib/pantry'
import { portionLabel, portionsOf } from '@/lib/portions'
import { inProfile, toggleInProfile } from '@/lib/profile'
import { cn } from '@/lib/utils'
import { foodName, foodReason } from '@/lib/food-name'
import { foodState } from '@/lib/food-state'

export const Route = createFileRoute('/_app/foods/$foodId/')({
  component: FoodPage,
})

const sources = {
  manual: 'foods.detail.sources.manual',
  open_food_facts: 'foods.detail.sources.openFoodFacts',
  label_photo: 'foods.detail.sources.labelPhoto',
} as const

function sourceKey(source: string) {
  return Object.hasOwn(sources, source) ? sources[source as keyof typeof sources] : null
}

function FoodPage() {
  const { t } = useTranslation()
  const { foodId } = Route.useParams()
  const navigate = useNavigate()
  const food = useFood(foodId)
  const profile = useProfile()
  const users = useUsersById()
  const pantry = usePantryFoodIds()
  const ownerId = useOwnerId()
  const canEdit = useCanEditFood(food)
  const canEditKitchen = useCanEditKitchen()
  const me = useMe()
  const [reporting, setReporting] = useState(false)

  if (!food) return <PageHeader title={t('fallback.food')} back />
  if (food.deletedAt) {
    return (
      <>
        <PageHeader title={foodName(food)} back />
        <p className="p-8 text-center text-sm text-muted-foreground">{t('foods.detail.deleted')}</p>
      </>
    )
  }

  const inPantry = pantry.has(food.id)
  const liked = inProfile(profile, 'likedFoodIds', food.id)
  const excluded = inProfile(profile, 'excludedFoodIds', food.id)
  const grades = foodGrades(food)
  const source = sourceKey(food.source)

  return (
    <>
      <PageHeader
        title={foodName(food)}
        subtitle={[food.brand, categoryLabel(food.category), foodState(food)].filter(Boolean).join(' · ')}
        back
        actions={
          canEdit && (
            <Button variant="ghost" size="icon" aria-label={t('foods.edit.action')} nativeButton={false} render={<Link to="/foods/$foodId/edit" params={{ foodId }} />}>
              <Pencil className="size-5" />
            </Button>
          )
        }
      />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-8 lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0 lg:px-8">
        <div className="space-y-4">
          <div className="flex items-start gap-4">
            {food.photoId && <Photo id={food.photoId} zoomable className="size-32 shrink-0 rounded-2xl bg-white object-contain sm:size-40" />}
            <section className="min-w-0 flex-1 space-y-3 rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span className="flex items-center gap-1.5">
                  {t('foods.glycemic')} <GlycemicBadge grade={food.glycemicGrade} />
                  {!food.glycemicGrade && <span className="text-muted-foreground">—</span>}
                </span>
                <span className="flex items-center gap-1.5">
                  {t('grades.protein.label')} <ProteinBadge grade={grades.protein} />
                </span>
                <span className="flex items-center gap-1.5">
                  {t('grades.volume.label')} <VolumeBadge grade={grades.volume} />
                </span>
              </div>
              {foodReason(food) ? (
                <p className="text-sm text-muted-foreground">{foodReason(food)}</p>
              ) : (
                <p className="text-sm text-muted-foreground">{t('foods.detail.noGlycemicGrade')}</p>
              )}
            </section>
          </div>
          {food.description && <p className="rounded-2xl border bg-card p-4 text-sm whitespace-pre-line">{food.description}</p>}

          <div className="grid auto-cols-fr grid-flow-col gap-2">
            {(canEditKitchen || inPantry) && <Toggle
              active={inPantry}
              disabled={!canEditKitchen}
              onClick={() => void togglePantry(food.id, inPantry, ownerId)}
              icon={Refrigerator}
              label={inPantry ? t('foods.pantry.inPantry') : t('foods.pantry.add')}
              activeClass="text-primary border-primary/50 bg-primary/10"
            />}
            <Toggle active={liked} onClick={() => void toggleInProfile(profile, 'likedFoodIds', food.id)} icon={Heart} label={t('foods.detail.like')} activeClass="text-fat [&_svg]:fill-fat" />
            <Toggle
              active={excluded}
              onClick={() => {
                void toggleInProfile(profile, 'excludedFoodIds', food.id)
                toast(excluded ? t('foods.detail.includedToast') : t('foods.detail.excludedToast'))
              }}
              icon={Ban}
              label={excluded ? t('foods.detail.excluded') : t('foods.detail.exclude')}
              activeClass="text-destructive"
            />
          </div>
        </div>

        <div className="space-y-4">
          <PortionNutrients food={food} />

          <p className="text-center text-xs text-muted-foreground">
            {food.kitchenId != null ? (
              t('foods.origin.kitchen', { name: users.get(food.createdBy) ?? '—' })
            ) : food.estimatedFields.length > 0 ? (
              t('foods.origin.unverified')
            ) : (
              <span className="font-medium text-primary">
                <BadgeCheck className="inline size-3.5 align-text-bottom" aria-hidden /> {t('foods.origin.base')}
              </span>
            )}{' '}
            · {source ? t(source) : food.source}
            {food.country && ` · ${t('foods.detail.country', { country: countryName(food.country) })}`}
            {food.barcode && ` · ${t('foods.detail.barcode', { code: food.barcode })}`}
          </p>

          {food.kitchenId == null && !canEdit && (
            <div className="space-y-2 rounded-2xl border bg-card p-4 text-sm">
              <p className="text-muted-foreground">{t('foods.detail.readOnly')}</p>
              <Button variant="outline" className="w-full" onClick={() => setReporting(true)}>
                <Flag className="size-4" /> {t('foods.report.action')}
              </Button>
            </div>
          )}
          {food.kitchenId != null && me?.isAdmin && <AddToBase food={food} />}
          <ReportDialog foodId={food.id} name={foodName(food)} open={reporting} onOpenChange={setReporting} />

          {canEdit && <ConfirmDelete
            title={t('foods.detail.deleteTitle', { name: foodName(food) })}
            description={t('foods.detail.deleteDescription')}
            onConfirm={async () => {
              await deleteRow('foods', food.id)
              await navigate({ to: '/foods' })
            }}
            trigger={
              <Button variant="ghost" className="w-full text-destructive">
                <Trash2 className="size-4" /> {t('foods.detail.deleteFood')}
              </Button>
            }
          />}
        </div>
      </main>
    </>
  )
}

/** For admins: a food of their kitchen, checked once more, goes into the general base. */
function AddToBase({ food }: { food: Food }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const online = useOnline()
  const foods = useFoods()
  const open = useMutation({
    mutationFn: async () => {
      await syncFully() // the form reads the food from the server, which may not have it yet
      await navigate({ to: '/admin/foods/$foodId', params: { foodId: food.id } })
    },
    onError: (error) => toast.error(errorText(error)),
  })

  if (isInBase(food, foods)) return <p className="text-center text-xs text-muted-foreground">{t('foods.toBase.already')}</p>
  return (
    <Button variant="outline" className="w-full" disabled={!online || open.isPending} onClick={() => open.mutate()}>
      <Users className="size-4" /> {t('foods.toBase.action')}
    </Button>
  )
}

function ReportDialog({ foodId, name, open, onOpenChange }: { foodId: string; name: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const online = useOnline()
  const [message, setMessage] = useState('')
  const send = useMutation({
    mutationFn: () => api.reportFood(foodId, message.trim()),
    onSuccess: () => {
      toast.success(t('foods.report.sent'))
      setMessage('')
      onOpenChange(false)
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('foods.report.title', { name })}</DialogTitle>
          <DialogDescription>{t('foods.report.description')}</DialogDescription>
        </DialogHeader>
        <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} rows={4} placeholder={t('foods.report.placeholder')} aria-label={t('foods.report.title', { name })} />
        {!online && <p className="text-sm text-destructive">{t('foods.report.needsInternet')}</p>}
        {send.error && <p className="text-sm text-destructive">{errorText(send.error)}</p>}
        <DialogFooter>
          <Button disabled={!online || send.isPending || message.trim().length < 3} onClick={() => send.mutate()}>
            {t('foods.report.send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Toggle({
  active,
  disabled,
  onClick,
  icon: Icon,
  label,
  activeClass,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  icon: LucideIcon
  label: string
  activeClass: string
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={cn('flex flex-col items-center gap-1 rounded-xl border bg-card py-3 text-xs font-medium text-muted-foreground transition-colors active:bg-muted', active && activeClass)}
    >
      <Icon className="size-5" />
      {label}
    </button>
  )
}

function PortionNutrients({ food }: { food: Food }) {
  const { t } = useTranslation()
  const [weight, setWeight] = useState(100)
  const portions = portionsOf(food).map((portion) => ({ grams: portion.grams, name: portionLabel(portion, 1, food.category) }))
  const presets = [{ grams: 100, label: '100 g' }, ...portions.map((p) => ({ grams: p.grams, label: `${p.name} · ${grams(p.grams)}` }))]
  const portion = portions.find((p) => p.grams === weight)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setWeight(preset.grams)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              weight === preset.grams ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {preset.label}
          </button>
        ))}
        <NumberStepper value={weight} onChange={setWeight} step={10} min={1} max={2000} unit="g" size="sm" className="ml-auto w-32 shrink-0" label={t('foods.grams')} />
      </div>
      <NutrientTable
        n={forGrams(food, weight)}
        estimated={food.estimatedFields}
        caption={portion ? t('foods.detail.perUnit', { unit: portion.name, grams: num(weight) }) : t('foods.detail.perGrams', { grams: num(weight) })}
      />
    </div>
  )
}
