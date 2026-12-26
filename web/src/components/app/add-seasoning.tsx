import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Under an ingredient, adds what goes on it. */
export function AddSeasoning({ food, onClick }: { food: string; onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      aria-label={t('recipes.addSeasoningFor', { food })}
      onClick={onClick}
      className="flex h-7 items-center gap-1 rounded-full border border-dashed px-2.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Plus className="size-3" /> {t('recipes.addSeasoning')}
    </button>
  )
}
