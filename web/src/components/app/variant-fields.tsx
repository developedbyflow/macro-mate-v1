import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { VariantDraftState } from '@/hooks/use-variant-draft'
import { AdjustGrams } from './adjust-grams'
import { NumberStepper } from './number-stepper'

export function VariantNameAndServings({ variant }: { variant: VariantDraftState }) {
  const { t } = useTranslation()
  const { draft, suggestedName, setName, setServings } = variant
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="variant-name">{t('recipes.variant.name')}</Label>
          <Input
            id="variant-name"
            value={draft.name}
            onChange={(e) => setName(e.target.value)}
            placeholder={draft.ingredients.length > 0 ? suggestedName : t('recipes.variant.namePlaceholder')}
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <span className="block text-sm font-medium">{t('recipes.variant.servings')}</span>
          <NumberStepper value={draft.servings} onChange={(v) => setServings(Math.max(1, Math.round(v)))} min={1} max={50} label={t('units.servings')} className="w-32" />
        </div>
      </div>
      <AdjustGrams variant={variant} />
    </div>
  )
}

/** Writing the calories changes all the grams. */
export function VariantKcal({ variant }: { variant: VariantDraftState }) {
  const { t } = useTranslation()
  if (variant.totals.total.kcal <= 0) return null
  return (
    <div className="space-y-1.5 border-t pt-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{t('recipes.variant.kcalPerServing')}</span>
        <NumberStepper
          value={variant.kcal}
          onChange={(value) => variant.setKcal(Math.round(value))}
          step={50}
          min={10}
          max={3000}
          unit="kcal"
          label={t('recipes.variant.kcalPerServing')}
          className="w-44"
        />
      </div>
      <p className="text-xs text-muted-foreground">{t('recipes.variant.kcalHint')}</p>
    </div>
  )
}
