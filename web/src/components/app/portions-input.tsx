import { Plus, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Portion } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { decimalText } from '@/lib/decimal'
import { newPortionGrams, type NewPortion } from '@/lib/food-draft'
import { grams } from '@/lib/format'
import { maxPortionName, maxPortions, portionLabel, withPortion } from '@/lib/portions'
import { cn } from '@/lib/utils'

type Props = {
  portions: Portion[]
  onChange: (portions: Portion[]) => void
  /** What is typed but not added yet. The form keeps it, so saving adds it too. */
  typed: NewPortion
  onType: (typed: NewPortion) => void
  category: string
}

export function PortionsInput({ portions, onChange, typed, onType, category }: Props) {
  const { t } = useTranslation()
  const weight = newPortionGrams(typed)
  const canAdd = weight != null && portions.length < maxPortions

  function add() {
    if (weight == null || !canAdd) return
    onChange(withPortion(portions, typed.name, weight))
    onType({ name: '', grams: '' })
  }

  /** Enter adds the portion, instead of saving the food. */
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    add()
  }

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">{t('foods.form.portions')}</legend>
      {portions.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {portions.map((portion, index) => {
            const label = portionLabel(portion, 1, category)
            const main = index === 0 && portions.length > 1
            return (
              <li key={index} className={cn('flex max-w-full items-center rounded-full border text-xs font-medium', main ? 'border-primary/50 bg-primary/10 text-primary' : 'bg-muted/40')}>
                <button
                  type="button"
                  aria-pressed={main}
                  disabled={portions.length === 1}
                  onClick={() => onChange([portion, ...portions.filter((p) => p !== portion)])}
                  className="min-w-0 truncate rounded-l-full py-1.5 pl-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {label} · {grams(portion.grams)}
                </button>
                <button
                  type="button"
                  aria-label={t('foods.form.removePortion', { name: label })}
                  onClick={() => onChange(portions.filter((p) => p !== portion))}
                  className="rounded-r-full py-1.5 pr-2.5 pl-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          aria-label={t('foods.form.portionName')}
          value={typed.name}
          onChange={(e) => onType({ ...typed, name: e.target.value })}
          onKeyDown={onKeyDown}
          placeholder={t('foods.form.portionNamePlaceholder')}
          maxLength={maxPortionName}
          className="h-10 min-w-0 flex-1"
        />
        <div className="relative w-22 shrink-0">
          <Input
            aria-label={t('foods.form.portionGrams')}
            inputMode="decimal"
            value={decimalText(typed.grams)}
            onChange={(e) => onType({ ...typed, grams: e.target.value })}
            onKeyDown={onKeyDown}
            placeholder="—"
            className="h-10 pr-7 tabular-nums"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">g</span>
        </div>
        <Button type="button" variant="outline" className="h-10 shrink-0" disabled={!canAdd} onClick={add}>
          <Plus className="size-4" /> {t('common.add')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t(portions.length > 1 ? 'foods.form.mainPortionHint' : 'foods.form.portionsHint')}</p>
    </fieldset>
  )
}
