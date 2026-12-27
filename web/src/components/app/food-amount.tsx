import { Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Food } from '@/api/types'
import { stepperStyles } from '@/lib/stepper-styles'
import { amountLabel, gramsOfTeaspoons, measureLabel, nearestTeaspoons, stepTeaspoons, teaspoonGrams } from '@/lib/teaspoons'
import { cn } from '@/lib/utils'
import { NumberStepper } from './number-stepper'

type Props = {
  food: Food | undefined
  grams: number
  onChange: (grams: number) => void
  /** For what goes on the scale. */
  step?: number
  size?: 'sm' | 'md'
  className?: string
  label: string
  /** When the grams of a spice are already written next to it. */
  hideGrams?: boolean
}

/** How much of a food: in teaspoons for a spice, in grams for the rest. */
export function FoodAmount({ food, grams, onChange, step = 10, size = 'md', className, label, hideGrams }: Props) {
  const { t } = useTranslation()
  const spoon = teaspoonGrams(food)
  if (!spoon) return <NumberStepper value={grams} onChange={onChange} step={step} min={1} unit="g" size={size} className={className} label={label} />

  const count = grams / spoon
  const { box, button } = stepperStyles(size)
  const change = (up: boolean) => onChange(gramsOfTeaspoons(stepTeaspoons(count, up), spoon))
  return (
    <div role="group" aria-label={label} className={cn(box, className)}>
      <button type="button" className={button} aria-label={t('common.decrease', { label })} disabled={stepTeaspoons(count, false) === nearestTeaspoons(count)} onClick={() => change(false)}>
        <Minus className="size-4" />
      </button>
      <output className="min-w-0 flex-1 text-center text-sm font-semibold whitespace-nowrap tabular-nums">{hideGrams ? measureLabel(food, grams) : amountLabel(food, grams)}</output>
      <button type="button" className={button} aria-label={t('common.increase', { label })} onClick={() => change(true)}>
        <Plus className="size-4" />
      </button>
    </div>
  )
}
