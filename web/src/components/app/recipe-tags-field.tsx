import { useMutation } from '@tanstack/react-query'
import { Pencil, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, ApiError } from '@/api/client'
import { Input } from '@/components/ui/input'
import { addRecipeTag } from '@/db/recipe-tags'
import { useAiStatus } from '@/hooks/use-ai-status'
import { useFoodsById, useRecipeTags } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { foodName } from '@/lib/food-name'
import { isMeal, maxTagLength, maxTags, meals, replaceTag, tagFrom, tagLabel } from '@/lib/recipe-tags'
import type { RecipeDraft } from '@/lib/recipes'
import { Chip } from './filters'
import { RecipeTagsDialog } from './recipe-tags-dialog'

const smallButton =
  '-my-2 flex items-center gap-1 rounded-md py-2 text-xs leading-none font-medium whitespace-nowrap text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50'

export function RecipeTagsField({ draft, foodIds, onChange }: { draft: RecipeDraft; foodIds: string[]; onChange: (change: (tags: string[]) => string[]) => void }) {
  const { t } = useTranslation()
  const ai = useAiStatus()
  const foods = useFoodsById()
  const ownerId = useOwnerId()
  const ofKitchen = useRecipeTags()
  const [typed, setTyped] = useState('')
  const [editing, setEditing] = useState(false)

  const tags = draft.tags ?? []
  const full = tags.length >= maxTags

  const suggest = useMutation({
    mutationFn: () =>
      api.suggestRecipeTags({
        name: draft.name,
        ingredients: foodIds.flatMap((id) => foodName(foods.get(id)) ?? []),
        prepTimeMin: draft.prepTimeMin,
      }),
    onSuccess: ({ tags: suggested }) => {
      onChange((current) => [...new Set([...current, ...suggested])].slice(0, maxTags))
      toast.success(t('recipes.tags.suggested', { tags: suggested.map(tagLabel).join(', ') }))
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('recipes.generate.aiFailed')),
  })

  function toggle(tag: string) {
    onChange((current) => (current.includes(tag) ? current.filter((x) => x !== tag) : [...current, tag]))
  }

  function addTyped() {
    const tag = tagFrom(typed, ofKitchen)
    setTyped('')
    if (!tag || full) return
    onChange((current) => [...new Set([...current, tag])])
    if (!isMeal(tag)) void addRecipeTag(tag, ownerId)
  }

  const chip = (tag: string) => (
    <Chip key={tag} active={tags.includes(tag)} disabled={full && !tags.includes(tag)} onClick={() => toggle(tag)}>
      {tagLabel(tag)}
    </Chip>
  )

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t('recipes.tags.title')}</h2>
        <button type="button" disabled={!ai.online || !ai.configured || !draft.name.trim() || suggest.isPending} onClick={() => suggest.mutate()} className={smallButton}>
          <Sparkles className="size-3.5" />
          {suggest.isPending ? t('recipes.tags.thinking') : t('recipes.tags.suggest')}
        </button>
      </div>
      <div role="group" aria-label={t('recipes.tags.meal')} className="space-y-1.5">
        <span className="block text-xs text-muted-foreground">{t('recipes.tags.meal')}</span>
        <div className="flex flex-wrap items-center gap-1.5">{meals.map(chip)}</div>
      </div>
      <div role="group" aria-label={t('recipes.tags.others')} className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {t('recipes.tags.others')}
          <button type="button" aria-label={`${t('recipes.tags.edit')}: ${t('recipes.tags.editTitle')}`} onClick={() => setEditing(true)} className={smallButton}>
            <Pencil className="size-3" /> {t('recipes.tags.edit')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Those of this recipe too, until the list on the phone has them. */}
          {[...new Set([...ofKitchen, ...tags.filter((tag) => !isMeal(tag))])].map(chip)}
          <Input
            value={typed}
            maxLength={maxTagLength}
            disabled={full}
            aria-label={t('recipes.tags.new')}
            placeholder={t('recipes.tags.new')}
            onChange={(e) => setTyped(e.target.value)}
            onBlur={addTyped}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              // Adds the tag instead of saving the recipe.
              e.preventDefault()
              addTyped()
            }}
            className="h-7 w-36 rounded-full px-3 text-xs md:text-xs"
          />
        </div>
      </div>
      <RecipeTagsDialog open={editing} onOpenChange={setEditing} onReplace={(from, to) => onChange((current) => replaceTag(current, from, to))} />
    </section>
  )
}
