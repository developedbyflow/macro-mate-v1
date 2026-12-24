import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Food } from '@/api/types'
import { Button } from '@/components/ui/button'
import { countryName } from '@/lib/countries'
import type { FoodDraft } from '@/lib/food-draft'
import { foodLabel } from '@/lib/food-state'
import { kcal, num } from '@/lib/format'
import { similarFoods } from '@/lib/similar-foods'
import { KitchenLabel } from './kitchen-label'

type Props = {
  draft: FoodDraft
  foods: Food[]
  onChoose: (food: Food) => Promise<void>
}

/** While someone writes a new food, shows the ones that may be the same, so it isn't added twice. */
export function ExistingFoods({ draft, foods, onChoose }: Props) {
  const { t } = useTranslation()
  const [others, setOthers] = useState<string[]>([])
  const [choosing, setChoosing] = useState(false)
  const { name, nameEn, brand } = draft
  const found = useMemo(() => similarFoods({ name, nameEn, brand }, foods).filter((food) => !others.includes(food.id)), [name, nameEn, brand, foods, others])

  if (found.length === 0) return null
  return (
    <section className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm">
      <h2 className="font-semibold">{t('foods.existing.title')}</h2>
      <ul className="divide-y">
        {found.map((food) => (
          <li key={food.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
            <div className="min-w-0 flex-1 basis-40">
              <div className="font-medium">
                {foodLabel(food)}
                {food.brand && <span className="text-muted-foreground"> · {food.brand}</span>} <KitchenLabel food={food} />
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {kcal(food.kcal)} kcal · {t('nutrients.proteinShort')} {num(food.proteinG)} · {t('nutrients.carbsShort')} {num(food.carbsG)} · {t('nutrients.fatShort')} {num(food.fatG)}
                {food.country && ` · ${countryName(food.country)}`}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={choosing}
              onClick={() => {
                setChoosing(true)
                void onChoose(food).finally(() => setChoosing(false))
              }}
            >
              {t('foods.existing.same')}
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" size="sm" variant="ghost" onClick={() => setOthers([...others, ...found.map((food) => food.id)])}>
        {t('foods.existing.other')}
      </Button>
    </section>
  )
}
