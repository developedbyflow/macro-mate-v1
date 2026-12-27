import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { EditedVariants } from '@/db/recipes'
import { difficulties, type RecipeDraft } from '@/lib/recipes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFoodsById } from '@/hooks/use-data'
import { copyOf, useVariantDrafts, type VariantDraft } from '@/hooks/use-variant-draft'
import { cn } from '@/lib/utils'
import { ConfirmDelete } from './confirm-delete'
import { addVariantStyle, Chip } from './filters'
import { IngredientsEditor } from './ingredients-editor'
import { MacroLine } from './nutrients'
import { NativeSelect } from './native-select'
import { NumberStepper } from './number-stepper'
import { PhotoInput } from './photo'
import { RecipeTagsField } from './recipe-tags-field'
import { StepsInput } from './steps-input'
import { VariantKcal, VariantNameAndServings } from './variant-fields'
import { diets, isDiet, readDiet } from '@/lib/recipe-tags'
import { stepRow, stepsOf, stepsToSave } from '@/lib/recipe-steps'
import { isOnDrive, videoLink } from '@/lib/video'

type Props = {
  initial: RecipeDraft
  /** At least one. One without an id is the first variant, not saved yet. */
  variants: { id?: string; draft: VariantDraft }[]
  /** The place of the one to show first. */
  start?: number
  /** While writing a new recipe. A saved one gets more variants from its page. */
  canAddVariant?: boolean
  submitLabel: string
  onSubmit: (draft: RecipeDraft, variants: EditedVariants) => Promise<void>
}

export function RecipeForm({ initial, variants: written, start = 0, canAddVariant = false, submitLabel, onSubmit }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const [steps, setSteps] = useState(() => {
    const written = stepsOf(initial)
    return written.length > 0 ? written.map(stepRow) : [stepRow()]
  })
  const { variants, removedIds, add, remove } = useVariantDrafts(written)
  const [pickedId, setPickedId] = useState(() => variants[start].id)
  const variant = variants.find((v) => v.id === pickedId) ?? variants[0]
  const showAdd = canAddVariant && variant.draft.ingredients.length > 0
  const isFirst = variants.length === 1 && variant.isNew && removedIds.length === 0
  const foods = useFoodsById()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof RecipeDraft>(key: K, value: RecipeDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  const ingredientIds = [...new Set(variants.flatMap((v) => v.draft.ingredients.map((x) => x.foodId)))]
  const read = readDiet(ingredientIds.map((id) => foods.get(id)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) {
      setError(t('recipes.form.nameRequired'))
      return
    }
    const empty = variants.find((v) => !v.isNew && v.draft.ingredients.length === 0)
    if (empty) {
      setPickedId(empty.id)
      setError(t('recipes.form.variantEmpty', { name: empty.draft.name || t('recipes.variant.title') }))
      return
    }
    const wordless = steps.findIndex((step) => step.photoId && !step.text.trim())
    if (wordless >= 0) {
      setError(t('recipes.form.stepTextRequired', { number: wordless + 1 }))
      return
    }
    const videoUrl = videoLink(draft.videoUrl ?? '')
    if (videoUrl == null) {
      setError(t('recipes.form.videoInvalid'))
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSubmit({ ...draft, ...stepsToSave(steps), videoUrl, name: draft.name.trim() }, { variants: variants.map((v) => v.toSave), removedIds, shownId: variant.id })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          <PhotoInput value={draft.photoId} onChange={(id) => set('photoId', id)} label={t('recipes.form.photo')} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="recipe-name">{t('recipes.name')}</Label>
            <Input id="recipe-name" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder={t('recipes.form.namePlaceholder')} className="h-10" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="block text-sm font-medium">{t('recipes.form.time')}</span>
            <NumberStepper value={draft.prepTimeMin ?? 0} onChange={(v) => set('prepTimeMin', v)} step={5} min={0} max={600} unit={t('recipes.form.minutesUnit')} className="w-full" label={t('recipes.form.minutes')} />
          </div>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium">{t('recipes.form.difficulty')}</span>
            <div className="grid h-10 grid-cols-3 overflow-hidden rounded-lg border">
              {difficulties.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => set('difficulty', d.value)}
                  className={cn('text-xs font-medium transition-colors', draft.difficulty === d.value ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground')}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="font-semibold">{t(isFirst ? 'recipes.form.firstVariant' : 'recipes.ingredients')}</h2>
          {isFirst && <p className="text-sm text-muted-foreground">{t('recipes.form.firstVariantHint')}</p>}
          {(variants.length > 1 || showAdd) && (
            <div role="group" aria-label={t('recipes.detail.variants')} className="flex flex-wrap items-center gap-1.5">
              {variants.map((v) => (
                <Chip key={v.id} active={v === variant} onClick={() => setPickedId(v.id)}>
                  <span className="max-w-56 truncate">{v.draft.name || v.suggestedName}</span>
                </Chip>
              ))}
              {showAdd && (
                <button type="button" onClick={() => setPickedId(add(copyOf(variant.draft)))} className={addVariantStyle}>
                  <Plus className="size-3" /> {t('recipes.detail.addVariant')}
                </button>
              )}
            </div>
          )}
          <VariantNameAndServings key={`name-${variant.id}`} variant={variant} />
          <IngredientsEditor
            key={variant.id}
            ingredients={variant.draft.ingredients}
            onChange={variant.setIngredients}
            confirmLabel={t(isFirst ? 'recipes.form.addToRecipe' : 'recipes.variant.addToVariant')}
          />
          {variant.draft.ingredients.length > 0 && (
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-medium">{t('recipes.variant.perServing')}</span>
                <MacroLine n={variant.totals.perServing} className="text-sm" />
              </div>
              <VariantKcal variant={variant} />
            </div>
          )}
          {variants.length > 1 &&
            (variant.isNew ? (
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(variant)}>
                <Trash2 className="size-4" /> {t('recipes.variant.delete')}
              </Button>
            ) : (
              <ConfirmDelete
                title={t('recipes.variant.deleteTitle')}
                description={t('recipes.variant.deleteDescription')}
                onConfirm={() => remove(variant)}
                trigger={
                  <Button variant="ghost" size="sm" className="text-destructive">
                    <Trash2 className="size-4" /> {t('recipes.variant.delete')}
                  </Button>
                }
              />
            ))}
        </section>
      </div>

      <div className="space-y-5">
        <RecipeTagsField draft={draft} foodIds={ingredientIds} onChange={(change) => setDraft((d) => ({ ...d, tags: change(d.tags ?? []) }))} />

        <div className="space-y-1.5">
          <Label htmlFor="diet">{t('recipes.diet.label')}</Label>
          <NativeSelect id="diet" value={draft.diet ?? 'auto'} onChange={(e) => set('diet', e.target.value)}>
            <option value="auto">{read === 'empty' ? t('recipes.diet.auto') : t('recipes.diet.autoIs', { diet: t(isDiet(read) ? `recipes.diet.names.${read}` : 'recipes.diet.autoNone') })}</option>
            {diets.map((diet) => (
              <option key={diet} value={diet}>
                {t(`recipes.diet.names.${diet}`)} ({t(`recipes.diet.about.${diet}`)})
              </option>
            ))}
            <option value="none">{t('recipes.diet.none')}</option>
          </NativeSelect>
          {(draft.diet ?? 'auto') === 'auto' && (read === 'mixed' || read === 'unknown') && <p className="text-xs text-muted-foreground">{t(`recipes.diet.why.${read}`)}</p>}
        </div>

        <section className="space-y-2">
          <h2 className="font-semibold">{t('recipes.instructions')}</h2>
          <StepsInput rows={steps} onChange={setSteps} />
        </section>

        <div className="space-y-1.5">
          <Label htmlFor="video">{t('recipes.form.video')}</Label>
          <Input id="video" inputMode="url" autoCapitalize="none" value={draft.videoUrl ?? ''} onChange={(e) => set('videoUrl', e.target.value)} placeholder={t('recipes.form.videoPlaceholder')} className="h-10" />
          <p className="text-xs text-muted-foreground">{t(isOnDrive(videoLink(draft.videoUrl ?? '') ?? '') ? 'recipes.form.videoDrive' : 'recipes.form.videoHint')}</p>
        </div>

        {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
