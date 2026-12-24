import { useTranslation } from 'react-i18next'
import type { Food } from '@/api/types'

/** Tells a food of the kitchen from the one with the same name in the general base. */
export function KitchenLabel({ food }: { food: Food }) {
  const { t } = useTranslation()
  if (food.kitchenId == null) return null
  return <span className="shrink-0 rounded-full bg-accent px-1.5 py-px text-[0.65rem] font-medium whitespace-nowrap text-accent-foreground">{t('foods.origin.kitchenShort')}</span>
}
