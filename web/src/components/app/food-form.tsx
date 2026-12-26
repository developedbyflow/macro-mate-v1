import { useMutation } from '@tanstack/react-query'
import { Check, ChevronDown, ScanBarcode, Sparkles } from 'lucide-react'
import { Fragment, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, ApiError } from '@/api/client'
import type { Food } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAiStatus } from '@/hooks/use-ai-status'
import { draftCountry, draftValues, enrichDraft, impossibleValues, isSameEverywhere, newPortionGrams, nutrientFields, type FoodDraft, type NutrientKey } from '@/lib/food-draft'
import { barcodeProblem, cleanBarcode, foodWithBarcode } from '@/lib/barcode'
import { categoryCodes, categoryLabel } from '@/lib/categories'
import { countryOptions } from '@/lib/countries'
import { proteinGrade, volumeGrade } from '@/lib/nutrition'
import { withPortion } from '@/lib/portions'
import { cn } from '@/lib/utils'
import { EstimatedBadge, GlycemicBadge, ProteinBadge, VolumeBadge } from './badges'
import { ExistingFoods } from './existing-foods'
import { NativeSelect } from './native-select'
import { PhotoInput } from './photo'
import { PortionsInput } from './portions-input'
import { Scanner } from './scanner'
import { currentLanguage, languages, locale, type Language } from '@/i18n'
import { decimalText } from '@/lib/decimal'
import { foodName, foodReason, formatFoodName, nameFields } from '@/lib/food-name'
import { hasState } from '@/lib/food-state'
import { isSaltInMg, saltFromSodium, sodiumFromSalt } from '@/lib/salt'

/** On a phone the sections follow one another; on a wide screen each one is a card. */
const card = 'space-y-4 lg:rounded-2xl lg:border lg:bg-card lg:p-5'

type Props = {
  initial: FoodDraft
  submitLabel: string
  onSubmit: (draft: FoodDraft) => Promise<void>
  /** The other foods, which this one may repeat. */
  foods: Food[]
  /** For a new food: what happens when it is one of the others. */
  onExisting?: (food: Food, draft: FoodDraft) => Promise<void>
}

export function FoodForm({ initial, submitLabel, onSubmit, foods, onExisting }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<string[]>([])
  const [typedSalt, setTypedSalt] = useState('')
  const [scanning, setScanning] = useState(false)
  const countries = useMemo(() => countryOptions(), [])
  const country = draftCountry(draft)
  const ai = useAiStatus()

  const enrich = useMutation({
    mutationFn: () => enrichDraft(draft),
    onSuccess: (next) => {
      setDraft(next)
      toast.success(t('foods.form.aiFilled'))
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('foods.form.aiUnreachable')),
  })

  const suggestCategory = useMutation({
    mutationFn: () => api.suggestCategory({ name: draft.name, nameEn: draft.nameEn, brand: draft.brand, description: draft.description }),
    onSuccess: ({ category }) => {
      set('category', category)
      toast.success(t('foods.form.categorySuggested', { category: categoryLabel(category) }))
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('foods.form.aiUnreachable')),
  })

  const save = useMutation({ mutationFn: onSubmit })

  function set<K extends keyof FoodDraft>(key: K, value: FoodDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  function setValue(key: NutrientKey, value: string) {
    setDraft((d) => ({ ...d, values: { ...d.values, [key]: value }, estimatedFields: d.estimatedFields.filter((f) => f !== key) }))
  }

  /** The text as typed, like "0,", until the sodium changes in another way. */
  const salt = sodiumFromSalt(typedSalt) === draft.values.sodiumMg ? typedSalt : saltFromSodium(draft.values.sodiumMg)

  function setSalt(value: string) {
    setTypedSalt(value)
    setValue('sodiumMg', sodiumFromSalt(value))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const problems: string[] = []
    if (!named) problems.push(t('foods.form.nameRequired'))
    if (!draft.category) problems.push(t('foods.form.categoryRequired'))
    if (codeProblem) problems.push(codeProblem)
    const values = draftValues(draft)
    if (nutrientFields.some((f) => values[f.key] == null)) problems.push(t('foods.form.valuesRequired'))
    const impossible = impossibleValues(values)
    if (impossible.length > 0) problems.push(t('foods.form.valuesImpossible', { fields: impossible.map((f) => `${f.label} (max. ${f.highest} ${f.unit})`).join(', ') }))
    const { name, grams } = draft.newPortion
    const weight = newPortionGrams(draft.newPortion)
    if ((name.trim() || grams.trim()) && weight == null) problems.push(t('foods.form.portionGramsRequired'))
    setErrors(problems)
    if (problems.length === 0) save.mutate(weight == null ? draft : { ...draft, portions: withPortion(draft.portions, name, weight) })
  }

  /** A code that was already saved never stops someone from changing the rest. */
  const newCode = draft.barcode !== initial.barcode
  const problem = newCode ? barcodeProblem(draft.barcode) : null
  const codeProblem = problem && t(problem === 'length' ? 'foods.form.barcodeLength' : 'foods.form.barcodeDigit')
  const codeOwner = newCode || onExisting ? foodWithBarcode(draft.barcode, foods) : undefined

  const missingCount = nutrientFields.filter((f) => !draft.values[f.key].trim()).length
  const values = draftValues(draft)
  const computed =
    values.kcal != null && values.proteinG != null
      ? (() => {
          const n = { kcal: values.kcal, proteinG: values.proteinG, carbsG: 0, fatG: 0, fiberG: 0, sodiumMg: 0 }
          return { protein: proteinGrade(n), volume: volumeGrade(n) }
        })()
      : null
  const named = !!(draft.name.trim() || draft.nameEn.trim())
  const aiHint = !ai.online ? t('foods.form.aiNeedsInternet') : !ai.configured ? t('foods.aiKeyMissing') : null

  return (
    <>
      <form onSubmit={submit} className="space-y-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-6">
          <section className={card}>
            <div className="flex items-start gap-4">
              <PhotoInput value={draft.photoId} onChange={(id) => set('photoId', id)} label={t('foods.form.photo')} />
              <div className="min-w-0 flex-1 space-y-3">
                <NameInput draft={draft} onChange={set} />
                <div className="space-y-1.5">
                  <Label htmlFor="brand">{t('foods.form.brand')}</Label>
                  <Input id="brand" value={draft.brand} onChange={(e) => set('brand', e.target.value)} placeholder={t('foods.form.optional')} className="h-10" />
                </div>
                <BarcodeInput
                  value={draft.barcode}
                  onChange={(code) => set('barcode', code)}
                  onScan={() => setScanning(true)}
                  problem={codeProblem}
                  warning={codeOwner && t('foods.form.barcodeTaken', { name: foodName(codeOwner) })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <Label htmlFor="category">{t('foods.form.category')}</Label>
                    <button
                      type="button"
                      disabled={!!aiHint || !named || suggestCategory.isPending}
                      onClick={() => suggestCategory.mutate()}
                      className="-my-2 flex items-center gap-1 rounded-md py-2 text-xs leading-none font-medium whitespace-nowrap text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                    >
                      <Sparkles className="size-3.5" />
                      {suggestCategory.isPending ? t('foods.form.thinking') : t('foods.form.suggestCategory')}
                    </button>
                  </div>
                  <NativeSelect id="category" value={draft.category} onChange={(e) => set('category', e.target.value)}>
                    <option value="">{t('foods.form.choose')}</option>
                    {categoryCodes.map((code) => (
                      <option key={code} value={code}>
                        {categoryLabel(code)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="country">{t('foods.form.country')}</Label>
                  <NativeSelect id="country" value={country} onChange={(e) => set('country', e.target.value)}>
                    <option value="">{t('foods.form.noCountry')}</option>
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              {draft.country == null && country && <p className="text-xs text-muted-foreground">{t('foods.form.countryGuessed')}</p>}
              {draft.country == null && isSameEverywhere(draft) && <p className="text-xs text-muted-foreground">{t('foods.form.countryNotNeeded')}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">{t('foods.form.description')}</Label>
              <Textarea id="description" value={draft.description} onChange={(e) => set('description', e.target.value)} placeholder={t('foods.form.descriptionPlaceholder')} maxLength={500} />
              <p className="text-xs text-muted-foreground">{t('foods.form.descriptionHint')}</p>
            </div>
          </section>
          {onExisting && <ExistingFoods draft={draft} foods={foods} onChoose={(food) => onExisting(food, draft)} />}
        </div>

        <div className="space-y-6">
          <section className={card}>
            <div className="flex items-end justify-between gap-2">
              <h2 className="font-semibold">{t('foods.form.valuesPer100')}</h2>
              <Button type="button" variant="secondary" size="sm" disabled={!!aiHint || enrich.isPending} onClick={() => enrich.mutate()}>
                <Sparkles className="size-4" />
                {enrich.isPending ? t('foods.form.thinking') : missingCount > 0 ? t('foods.form.aiFill') : t('foods.form.recalculateGrades')}
              </Button>
            </div>
            {aiHint && <p className="text-xs text-muted-foreground">{aiHint}</p>}
            {hasState(draft.category) && (
              <div className="space-y-1.5">
                <Label htmlFor="state">{t('foods.form.state')}</Label>
                <NativeSelect id="state" value={draft.cooked ? 'cooked' : 'uncooked'} onChange={(e) => set('cooked', e.target.value === 'cooked')}>
                  <option value="uncooked">{t('foods.state.uncooked')}</option>
                  <option value="cooked">{t('foods.state.cooked')}</option>
                </NativeSelect>
                <p className="text-xs text-muted-foreground">{t('foods.form.stateHint')}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {nutrientFields.map((field) => (
                <Fragment key={field.key}>
                  {field.key === 'sodiumMg' && <ValueInput label={t('foods.form.salt')} unit="g" value={salt} onChange={setSalt} onBlur={() => isSaltInMg(typedSalt) && setTypedSalt('')} />}
                  <ValueInput
                    label={field.label}
                    unit={field.unit}
                    value={draft.values[field.key]}
                    onChange={(value) => setValue(field.key, value)}
                    estimated={draft.estimatedFields.includes(field.key)}
                    className={field.key === 'kcal' ? 'col-span-2' : undefined}
                  />
                </Fragment>
              ))}
              <p className="col-span-2 text-xs text-muted-foreground">{t('foods.form.saltHint')}</p>
            </div>
            {draft.estimatedFields.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">{t('foods.form.estimatedHint')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => set('estimatedFields', [])}>
                  <Check className="size-4" /> {t('foods.form.confirmEstimates')}
                </Button>
              </div>
            )}
            <PortionsInput
              portions={draft.portions}
              onChange={(portions) => set('portions', portions)}
              typed={draft.newPortion}
              onType={(typed) => set('newPortion', typed)}
              category={draft.category}
            />
          </section>

          <section className={card}>
            <h2 className="font-semibold">{t('foods.form.grades')}</h2>
            {(computed || draft.glycemicGrade) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {draft.glycemicGrade && (
                  <span className="flex items-center gap-1.5">
                    {t('foods.glycemic')} <GlycemicBadge grade={draft.glycemicGrade} />
                  </span>
                )}
                {computed && (
                  <>
                    <span className="flex items-center gap-1.5">
                      {t('grades.protein.label')} <ProteinBadge grade={computed.protein} />
                    </span>
                    <span className="flex items-center gap-1.5">
                      {t('grades.volume.label')} <VolumeBadge grade={computed.volume} />
                    </span>
                  </>
                )}
              </div>
            )}
            {draft.glycemicGrade ? (
              <>
                {foodReason(draft) && <p className="text-sm text-muted-foreground">{foodReason(draft)}</p>}
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="glycemic-grade">{t('foods.form.glycemicGrade')}</Label>
                  <NativeSelect id="glycemic-grade" className="w-24" value={draft.glycemicGrade} onChange={(e) => set('glycemicGrade', e.target.value || null)}>
                    {['A', 'B', 'C'].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t('foods.form.glycemicHint')}</p>
            )}
            {computed && <p className="text-xs text-muted-foreground">{t('foods.form.computedFromValues')}</p>}
          </section>

          {errors.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}

          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={save.isPending}>
            {submitLabel}
          </Button>
        </div>
      </form>
      {scanning && (
        <Scanner
          onDetected={(code) => {
            set('barcode', cleanBarcode(code))
            setScanning(false)
          }}
          onClose={() => setScanning(false)}
        />
      )}
    </>
  )
}

const nameExamples: Record<Language, string> = { ro: 'Iaurt grecesc 2%', en: 'Greek yogurt 2%' }

/** One field for the name in every language: the list says which one is being written. */
function NameInput({ draft, onChange }: { draft: FoodDraft; onChange: (field: 'name' | 'nameEn', value: string) => void }) {
  const { t } = useTranslation()
  const [language, setLanguage] = useState(currentLanguage)
  const languageName = new Intl.DisplayNames(locale(), { type: 'language' })
  const field = nameFields[language]
  const named = languages.some((l) => draft[nameFields[l]].trim())

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <span id="name-in">{t('foods.form.nameIn')}</span>
        <span className="relative">
          <select
            id="name-language"
            aria-label={t('foods.form.nameLanguage')}
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="cursor-pointer appearance-none rounded-md border border-input bg-card py-0.5 pr-6 pl-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {languages.map((l) => (
              <option key={l} value={l}>
                {languageName.of(l)}
                {named && l !== language && !draft[nameFields[l]].trim() && ` · ${t('foods.form.untranslated')}`}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-1.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </span>
      </div>
      <Input
        id="name"
        aria-labelledby="name-in name-language"
        value={draft[field]}
        onChange={(e) => onChange(field, e.target.value)}
        onBlur={() => onChange(field, formatFoodName(draft[field]))}
        placeholder={t('foods.form.namePlaceholder', { name: nameExamples[language] })}
        className="h-10"
      />
    </div>
  )
}

function BarcodeInput({ value, onChange, onScan, problem, warning }: { value: string; onChange: (code: string) => void; onScan: () => void; problem?: string | null; warning?: string }) {
  const { t } = useTranslation()
  const [typing, setTyping] = useState(false)
  // A code is always too short until its last digit.
  const message = typing ? warning : (problem ?? warning)

  return (
    <div className="space-y-1.5">
      <Label htmlFor="barcode">{t('foods.form.barcode')}</Label>
      <div className="flex gap-2">
        <Input
          id="barcode"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(cleanBarcode(e.target.value))}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          placeholder={t('foods.form.optional')}
          aria-invalid={!typing && !!problem}
          aria-describedby={message ? 'barcode-message' : undefined}
          className="h-10 tabular-nums"
        />
        <Button type="button" variant="outline" size="icon-lg" className="size-10" aria-label={t('foods.scanBarcode')} onClick={onScan}>
          <ScanBarcode className="size-5" />
        </Button>
      </div>
      {message && (
        <p id="barcode-message" className="text-xs text-destructive">
          {message}
        </p>
      )}
    </div>
  )
}

function ValueInput({ label, unit, value, onChange, onBlur, estimated, className }: { label: string; unit: string; value: string; onChange: (value: string) => void; onBlur?: () => void; estimated?: boolean; className?: string }) {
  return (
    <label className={cn('space-y-1.5', className)}>
      <span className="flex items-center gap-1.5 text-sm font-medium">
        {label}
        {estimated && <EstimatedBadge />}
      </span>
      <div className="relative">
        <Input
          inputMode="decimal"
          value={decimalText(value)}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className={cn('h-10 pr-12 tabular-nums', estimated && 'border-kcal/60 bg-kcal/5')}
          placeholder="—"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
      </div>
    </label>
  )
}
