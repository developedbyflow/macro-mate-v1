import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { MealItem } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { newId, saveRow } from '@/db/mutations'
import { useFoodsById, useRecipesById, useVariantsById } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { entryName } from '@/lib/journal'
import { MealItems } from './meal-items'

/** Open while there are `items`. */
export function SaveMealDialog({ items, onClose }: { items: MealItem[] | null; onClose: () => void }) {
  return (
    <Dialog open={items !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{items && <SaveMealForm items={items} onClose={onClose} />}</DialogContent>
    </Dialog>
  )
}

function SaveMealForm({ items, onClose }: { items: MealItem[]; onClose: () => void }) {
  const { t } = useTranslation()
  const ownerId = useOwnerId()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const recipes = useRecipesById()
  const [name, setName] = useState('')

  const suggested = items
    .slice(0, 2)
    .map((item) => entryName(item, foods, variants, (id) => recipes.get(id)?.name ?? t('fallback.recipe')))
    .join(' + ')

  async function save() {
    await saveRow('savedMeals', { id: newId(), name: name.trim() || suggested, items: items.map((item) => ({ ...item, id: newId() })) }, ownerId)
    toast.success(t('plans.savedMeals.saved'))
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('plans.savedMeals.save')}</DialogTitle>
        <DialogDescription>{t('plans.savedMeals.saveDescription')}</DialogDescription>
      </DialogHeader>
      <form
        id="save-meal"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Input aria-label={t('plans.savedMeals.nameLabel')} value={name} onChange={(e) => setName(e.target.value)} placeholder={suggested} className="h-10" />
      </form>
      <div className="max-h-[40dvh] overflow-y-auto rounded-xl border">
        <MealItems items={items} />
      </div>
      <DialogFooter>
        <Button type="submit" form="save-meal">
          {t('common.save')}
        </Button>
      </DialogFooter>
    </>
  )
}
