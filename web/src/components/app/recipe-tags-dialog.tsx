import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { addRecipeTag, deleteRecipeTag, renameRecipeTag } from '@/db/recipe-tags'
import { useRecipes, useRecipeTags } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { isMeal, isSameTag, maxTagLength, tagFrom, tagLabel } from '@/lib/recipe-tags'
import { ConfirmDelete } from './confirm-delete'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Tells the recipe being written, which isn't saved yet. Without `to`, the tag is gone. */
  onReplace: (from: string, to?: string) => void
}

/** Changes are saved at once. It has no form of its own: Enter would also save the recipe behind it. */
export function RecipeTagsDialog({ open, onOpenChange, onReplace }: Props) {
  const { t } = useTranslation()
  const ownerId = useOwnerId()
  const tags = useRecipeTags()
  const recipes = useRecipes()
  const [typed, setTyped] = useState('')

  /** Null when the name is already taken. */
  function newName(text: string, others: string[]) {
    const name = tagFrom(text, others)
    if (!name) return null
    if (!isMeal(name) && !others.some((tag) => isSameTag(tag, name))) return name
    toast.error(t('recipes.tags.exists', { tag: tagLabel(name) }))
    return null
  }

  async function add() {
    if (!typed.trim()) return
    const name = newName(typed, tags)
    if (!name) return
    setTyped('')
    await addRecipeTag(name, ownerId)
  }

  async function rename(from: string, text: string) {
    if (text.trim() === from) return true
    const to = newName(text, tags.filter((tag) => tag !== from))
    if (!to) return false
    await renameRecipeTag(from, to, ownerId)
    onReplace(from, to)
    toast.success(t('recipes.tags.renamed', { from, to }))
    return true
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('recipes.tags.editTitle')}</DialogTitle>
          <DialogDescription>{t('recipes.tags.editDescription')}</DialogDescription>
        </DialogHeader>
        <ul className="-mx-1 max-h-[45dvh] space-y-1.5 overflow-y-auto px-1 py-0.5">
          {tags.map((tag) => {
            const count = recipes.filter((r) => r.tags?.some((x) => isSameTag(x, tag))).length
            return (
              <li key={tag} className="flex items-center gap-1.5">
                <TagName tag={tag} onRename={(text) => rename(tag, text)} />
                <ConfirmDelete
                  title={t('recipes.tags.deleteTitle', { tag })}
                  description={count === 0 ? t('recipes.tags.deleteUnused') : t('recipes.tags.deleteUsed', { count })}
                  onConfirm={async () => {
                    await deleteRecipeTag(tag, ownerId)
                    onReplace(tag)
                  }}
                  trigger={
                    <Button variant="ghost" size="icon" aria-label={t('common.deleteNamed', { name: tag })} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-4" />
                    </Button>
                  }
                />
              </li>
            )
          })}
          {tags.length === 0 && <li className="py-3 text-center text-sm text-muted-foreground">{t('recipes.tags.empty')}</li>}
        </ul>
        <div className="flex gap-2 border-t pt-4">
          <Input
            value={typed}
            maxLength={maxTagLength}
            aria-label={t('recipes.tags.new')}
            placeholder={t('recipes.tags.new')}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              void add()
            }}
            className="h-9 flex-1"
          />
          <Button size="lg" disabled={!typed.trim()} onClick={() => void add()}>
            <Plus className="size-4" /> {t('recipes.tags.add')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Saved when you leave it or press Enter. Goes back to the old name when the new one can't be used. */
function TagName({ tag, onRename }: { tag: string; onRename: (text: string) => Promise<boolean> }) {
  const { t } = useTranslation()
  const [text, setText] = useState(tag)
  return (
    <Input
      value={text}
      maxLength={maxTagLength}
      aria-label={t('recipes.tags.name', { tag })}
      onChange={(e) => setText(e.target.value)}
      onBlur={async () => {
        if (!(await onRename(text))) setText(tag)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      className="h-9 flex-1"
    />
  )
}
