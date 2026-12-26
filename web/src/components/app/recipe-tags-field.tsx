import { useMutation } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, ApiError } from '@/api/client'
import { Input } from '@/components/ui/input'
import { useAiStatus } from '@/hooks/use-ai-status'
import { useFoodsById, useRecipes } from '@/hooks/use-data'
import { foodName } from '@/lib/food-name'
import { groupOf, maxTagLength, maxTags, ownTags, tagFrom, tagGroups, tagLabel, type TagGroup } from '@/lib/recipe-tags'
import type { RecipeDraft } from '@/lib/recipes'
import { Chip } from './filters'

const groups = Object.keys(tagGroups) as TagGroup[]

export function RecipeTagsField({ draft, onChange }: { draft: RecipeDraft; onChange: (change: (tags: string[]) => string[]) => void }) {
  const { t } = useTranslation()
  const ai = useAiStatus()
  const foods = useFoodsById()
  const recipes = useRecipes()
  const [typed, setTyped] = useState('')

  const tags = draft.tags ?? []
  const own = ownTags([...recipes, draft])
  const full = tags.length >= maxTags
  const hasCuisine = tags.some((tag) => groupOf(tag) === 'cuisine')

  const suggest = useMutation({
    mutationFn: () =>
      api.suggestRecipeTags({
        name: draft.name,
        ingredients: draft.ingredientFoodIds.flatMap((id) => foodName(foods.get(id)) ?? []),
        prepTimeMin: draft.prepTimeMin,
      }),
    onSuccess: (result) => {
      // The cuisine you chose stays the only one.
      const suggested = hasCuisine ? result.tags.filter((tag) => groupOf(tag) !== 'cuisine') : result.tags
      onChange((current) => [...new Set([...current, ...suggested])].slice(0, maxTags))
      toast.success(t('recipes.tags.suggested', { tags: suggested.map(tagLabel).join(', ') }))
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('recipes.generate.aiFailed')),
  })

  function toggle(tag: string) {
    onChange((current) => (current.includes(tag) ? current.filter((x) => x !== tag) : [...current, tag]))
  }

  function addTyped() {
    const tag = tagFrom(typed, own)
    setTyped('')
    if (tag && !full) onChange((current) => [...new Set([...current, tag])])
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t('recipes.tags.title')}</h2>
        <button
          type="button"
          disabled={!ai.online || !ai.configured || !draft.name.trim() || suggest.isPending}
          onClick={() => suggest.mutate()}
          className="-my-2 flex items-center gap-1 rounded-md py-2 text-xs leading-none font-medium whitespace-nowrap text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        >
          <Sparkles className="size-3.5" />
          {suggest.isPending ? t('recipes.tags.thinking') : t('recipes.tags.suggest')}
        </button>
      </div>
      {groups.map((group) => (
        <div key={group} role="group" aria-label={t(`recipes.tags.groups.${group}`)} className="space-y-1.5">
          <span className="block text-xs text-muted-foreground">{t(`recipes.tags.groups.${group}`)}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {[...tagGroups[group], ...(group === 'other' ? own : [])].map((tag) => (
              <Chip key={tag} active={tags.includes(tag)} disabled={full && !tags.includes(tag)} onClick={() => toggle(tag)}>
                {tagLabel(tag)}
              </Chip>
            ))}
            {group === 'other' && (
              <Input
                value={typed}
                maxLength={maxTagLength}
                disabled={full}
                aria-label={t('recipes.tags.own')}
                placeholder={t('recipes.tags.own')}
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
            )}
          </div>
        </div>
      ))}
    </section>
  )
}
