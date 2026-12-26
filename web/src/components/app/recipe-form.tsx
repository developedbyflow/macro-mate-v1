import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { difficulties, type RecipeDraft } from '@/lib/recipes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFoodsById } from '@/hooks/use-data'
import { useVariantDraft, type VariantDraft } from '@/hooks/use-variant-draft'
import { cn } from '@/lib/utils'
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
  /** Of a recipe that exists. Its ingredients are changed in its variants. */
  foodIds?: string[]
  submitLabel: string
  onSubmit: (draft: RecipeDraft, first: VariantDraft) => Promise<void>
}

export function RecipeForm({ initial, foodIds, submitLabel, onSubmit }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const [steps, setSteps] = useState(() => {
    const written = stepsOf(initial)
    return written.length > 0 ? written.map(stepRow) : [stepRow()]
  })
  const variant = useVariantDraft({ name: '', servings: 1, ingredients: [] })
  const foods = useFoodsById()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof RecipeDraft>(key: K, value: RecipeDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  const ingredientIds = foodIds ?? variant.draft.ingredients.map((x) => x.foodId)
  const read = readDiet(ingredientIds.map((id) => foods.get(id)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) {
      setError(t('recipes.form.nameRequired'))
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
      await onSubmit({ ...draft, ...stepsToSave(steps), videoUrl, name: draft.name.trim() }, variant.toSave)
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
          <h2 className="font-semibold">{t(foodIds ? 'recipes.ingredients' : 'recipes.form.firstVariant')}</h2>
          {foodIds ? (
            <p className="text-sm text-muted-foreground">{t('recipes.form.ingredientsInVariant')}</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{t('recipes.form.firstVariantHint')}</p>
              <VariantNameAndServings variant={variant} />
              <IngredientsEditor ingredients={variant.draft.ingredients} onChange={variant.setIngredients} confirmLabel={t('recipes.form.addToRecipe')} />
              {variant.draft.ingredients.length > 0 && (
                <div className="space-y-3 rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="text-sm font-medium">{t('recipes.variant.perServing')}</span>
                    <MacroLine n={variant.totals.perServing} className="text-sm" />
                  </div>
                  <VariantKcal variant={variant} />
                </div>
              )}
            </>
          )}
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
                {t(`recipes.diet.names.${diet}`)}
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
