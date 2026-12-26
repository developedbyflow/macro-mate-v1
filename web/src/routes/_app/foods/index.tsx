import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronDown, Droplet, Dumbbell, House, MapPin, MoreHorizontal, Pencil, Plus, Refrigerator, Salad, Search, Trash2, type LucideIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Food } from '@/api/types'
import { GradeBadges } from '@/components/app/badges'
import { ConfirmDelete } from '@/components/app/confirm-delete'
import { FoodTable } from '@/components/app/food-table'
import { KitchenLabel } from '@/components/app/kitchen-label'
import { PageHeader } from '@/components/app/page-header'
import { Photo } from '@/components/app/photo'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { deleteRow } from '@/db/mutations'
import { useCanAddFood, useCanEditFoods, useExclusions, useFoods, usePantryFoodIds } from '@/hooks/use-data'
import { useDesktop } from '@/hooks/use-desktop'
import { categoryCodes, categoryLabel } from '@/lib/categories'
import { countryOptions, matchesCountry } from '@/lib/countries'
import { kcal, num } from '@/lib/format'
import { foodGrades, isExcluded } from '@/lib/nutrition'
import { search } from '@/lib/search'
import { cn } from '@/lib/utils'
import { foodName, foodSearchText } from '@/lib/food-name'
import { foodState } from '@/lib/food-state'

const scopes = ['pantry', 'kitchen', 'all'] as const
type Scope = (typeof scopes)[number]
type Filter = { category?: string; glycemic?: string; protein?: string; volume?: string; country?: string }
type ListSearch = Filter & { q?: string; scope?: Scope }

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

export const Route = createFileRoute('/_app/foods/')({
  /** In the address, so the list is as it was when you come back from a food. */
  validateSearch: (search: Record<string, unknown>): ListSearch => ({
    // The router reads a search made only of digits as a number.
    q: text(typeof search.q === 'number' ? String(search.q) : search.q),
    scope: scopes.find((scope) => scope === search.scope),
    category: text(search.category),
    glycemic: text(search.glycemic),
    protein: text(search.protein),
    volume: text(search.volume),
    country: text(search.country),
  }),
  component: FoodsPage,
})

function FoodsPage() {
  const { t } = useTranslation()
  const canAdd = useCanAddFood()
  const foods = useFoods()
  const exclusions = useExclusions()
  const desktop = useDesktop()
  const navigate = Route.useNavigate()
  const { q, scope: chosenScope, category, glycemic, protein, volume, country } = Route.useSearch()
  // Typing doesn't wait for the address to change.
  const [query, setQuery] = useState(q ?? '')
  const canEditFood = useCanEditFoods()
  const [deleting, setDeleting] = useState<{ food: Food; open: boolean } | null>(null)
  const pantry = usePantryFoodIds()
  const scope = chosenScope ?? (pantry.size > 0 ? 'pantry' : 'all')

  const askDelete = (food: Food) => setDeleting({ food, open: true })

  function change(changes: ListSearch) {
    void navigate({ search: (current) => ({ ...current, ...changes }), replace: true, resetScroll: false })
  }

  const kitchenCount = useMemo(() => foods.filter((f) => f.kitchenId != null).length, [foods])

  const visible = useMemo(() => {
    const filtered = foods.filter((f) => {
      const grades = foodGrades(f)
      return (
        !isExcluded(f, exclusions) &&
        (!category || f.category === category) &&
        (scope === 'all' || (scope === 'pantry' ? pantry.has(f.id) : f.kitchenId != null)) &&
        matchesCountry(f, country ?? null) &&
        (!glycemic || grades.glycemic === glycemic) &&
        (!protein || grades.protein === protein) &&
        (!volume || grades.volume === volume)
      )
    })
    return search(filtered, query, foodSearchText)
  }, [foods, exclusions, category, glycemic, protein, volume, country, scope, pantry, query])

  const usedCategories = useMemo(() => categoryCodes.filter((c) => foods.some((f) => f.category === c && !isExcluded(f, exclusions))), [foods, exclusions])

  const countries = useMemo(() => countryOptions([...new Set(foods.flatMap((f) => f.country ?? []))]), [foods])

  const hasActions = !desktop && visible.some(canEditFood)

  return (
    <>
      <PageHeader
        title={t('nav.foods')}
        subtitle={t('foods.list.shownOfTotal', { shown: visible.length, total: foods.length })}
        actions={
          canAdd && (
            <Button size="sm" nativeButton={false} render={<Link to="/foods/new" />}>
              <Plus className="size-4" /> {t('common.add')}
            </Button>
          )
        }
      />
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 border-b border-border/60 bg-background/90 backdrop-blur-md lg:static lg:border-b-0">
        <div className="mx-auto max-w-2xl space-y-2 px-4 py-2 lg:mx-0 lg:max-w-none lg:px-8">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => {
                setQuery(e.target.value)
                change({ q: e.target.value || undefined })
              }}
              placeholder={t('foods.list.search')} className="h-10 pl-9" />
          </div>
          <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
            <div className="flex shrink-0 overflow-hidden rounded-full border text-xs font-medium">
              <ScopeButton active={scope === 'pantry'} onClick={() => change({ scope: 'pantry' })}>
                <Refrigerator className="size-3.5" /> {t('foods.pantry.count', { value: pantry.size })}
              </ScopeButton>
              <ScopeButton active={scope === 'kitchen'} onClick={() => change({ scope: 'kitchen' })}>
                <House className="size-3.5" /> {t('foods.list.kitchen', { value: kitchenCount })}
              </ScopeButton>
              <ScopeButton active={scope === 'all'} onClick={() => change({ scope: 'all' })}>
                {t('foods.list.all')}
              </ScopeButton>
            </div>
            <GradeSelect icon={Droplet} label={t('foods.glycemic')} value={glycemic} onChange={(glycemic) => change({ glycemic })} />
            <GradeSelect icon={Dumbbell} label={t('grades.protein.label')} value={protein} onChange={(protein) => change({ protein })} />
            <GradeSelect icon={Salad} label={t('grades.volume.label')} value={volume} onChange={(volume) => change({ volume })} />
            {countries.length > 1 && (
              <FilterSelect
                icon={MapPin}
                label={t('foods.list.country')}
                all={t('foods.list.countryAll')}
                options={countries.map((c) => ({ value: c.code, label: c.name }))}
                value={country}
                onChange={(country) => change({ country })}
              />
            )}
            {usedCategories.map((c) => (
              <Chip key={c} active={category === c} onClick={() => change({ category: category === c ? undefined : c })}>
                {categoryLabel(c)}
              </Chip>
            ))}
          </div>
        </div>
      </div>
      <main className="mx-auto max-w-2xl px-2 pt-1 lg:mx-0 lg:max-w-none lg:px-8 lg:pt-2 lg:pb-8">
        {desktop ? (
          visible.length > 0 && <FoodTable foods={visible} pantry={pantry} markKitchen={scope === 'all'} onDelete={askDelete} />
        ) : (
          <ul>
            {visible.map((food) => (
              <li key={food.id} className={cn('flex items-center rounded-xl', scope === 'all' && food.kitchenId != null && 'bg-primary/10')}>
                <Link to="/foods/$foodId" params={{ foodId: food.id }} draggable={false} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2.5 active:bg-muted">
                  <Photo id={food.photoId} zoomable className="size-11 shrink-0 rounded-lg" fallback={<span className="text-sm font-semibold">{foodName(food).slice(0, 1)}</span>} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      {pantry.has(food.id) && <Refrigerator className="size-3.5 shrink-0 text-primary" />}
                      <span className="truncate">{foodName(food)}</span>
                      {food.brand && <span className="truncate text-muted-foreground">· {food.brand}</span>}
                      <KitchenLabel food={food} />
                    </div>
                    <div className="truncate text-xs text-muted-foreground tabular-nums">
                      {foodState(food) && `${foodState(food)} · `}
                      {kcal(food.kcal)} kcal · {t('nutrients.proteinShort')} {num(food.proteinG)} · {t('nutrients.carbsShort')} {num(food.carbsG)} · {t('nutrients.fatShort')} {num(food.fatG)} · {categoryLabel(food.category)}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <GradeBadges grades={foodGrades(food)} />
                  </div>
                </Link>
                {hasActions && <div className="w-8 shrink-0">{canEditFood(food) && <FoodMenu food={food} onDelete={askDelete} />}</div>}
              </li>
            ))}
          </ul>
        )}
        {visible.length === 0 && (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            {t(foods.length === 0 ? 'foods.list.emptyDatabase' : scope === 'kitchen' && kitchenCount === 0 ? 'foods.list.emptyKitchen' : 'foods.list.noResults')}
          </div>
        )}
      </main>
      {deleting && (
        <ConfirmDelete
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ ...deleting, open })}
          title={t('foods.detail.deleteTitle', { name: foodName(deleting.food) })}
          description={t('foods.detail.deleteDescription')}
          onConfirm={async () => {
            await deleteRow('foods', deleting.food.id)
            toast.success(t('foods.list.deleted', { name: foodName(deleting.food) }))
          }}
        />
      )}
    </>
  )
}

/** On a phone there is no room for two buttons on each row. */
function FoodMenu({ food, onDelete }: { food: Food; onDelete: (food: Food) => void }) {
  const { t } = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="h-11 w-8 text-muted-foreground" aria-label={t('foods.list.options', { name: foodName(food) })} />}>
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="py-2.5 pr-4" render={<Link to="/foods/$foodId/edit" params={{ foodId: food.id }} />}>
          <Pencil className="size-4" /> {t('foods.edit.action')}
        </DropdownMenuItem>
        <DropdownMenuItem className="py-2.5 pr-4" variant="destructive" onClick={() => onDelete(food)}>
          <Trash2 className="size-4" /> {t('common.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ScopeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('flex items-center gap-1 px-3 py-1 whitespace-nowrap', active ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground')}
    >
      {children}
    </button>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground',
      )}
    >
      {children}
    </button>
  )
}

function GradeSelect({ label, ...props }: { icon: LucideIcon; label: string; value?: string; onChange: (value?: string) => void }) {
  const { t } = useTranslation()
  return <FilterSelect label={label} all={t('foods.list.gradeAll', { label })} options={['A', 'B', 'C'].map((g) => ({ value: g, label: `${label} ${g}` }))} {...props} />
}

type FilterSelectProps = {
  icon: LucideIcon
  label: string
  all: string
  options: { value: string; label: string }[]
  value?: string
  onChange: (value?: string) => void
}

function FilterSelect({ icon: Icon, label, all, options, value, onChange }: FilterSelectProps) {
  return (
    <label
      className={cn(
        'relative flex shrink-0 cursor-pointer items-center gap-1 rounded-full border py-1 pr-6 pl-3 text-xs font-medium whitespace-nowrap transition-colors',
        value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground',
      )}
    >
      <Icon className="size-3.5" />
      <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} className="cursor-pointer appearance-none bg-transparent outline-none">
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3" />
    </label>
  )
}
