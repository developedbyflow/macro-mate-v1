import { ChevronDown, Pencil, Plus, RefreshCw, Ruler, Trash2, TrendingDown, Weight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { UserProfile, WeightEntry } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { changeMeasure, deleteMeasure } from '@/db/measurements'
import { deleteRow, newId, saveRow } from '@/db/mutations'
import { useMeasurements } from '@/hooks/use-data'
import { useOwnerId } from '@/hooks/use-owner'
import { addDays, dayAndDate, shortDate } from '@/lib/dates'
import { fixedOne, kcal, kg, signedFixedOne } from '@/lib/format'
import { currentWeight } from '@/lib/goals'
import { isOwnMeasure, isSameMeasure, measureLabel, ownMeasures, readingsOf, waist, weight, weightReadings, type Measure } from '@/lib/measures'
import { readingSeries, recentAverage, weeklyAverages, type Reading } from '@/lib/progress'
import { targetsForWeight } from '@/lib/targets'
import { ConfirmDelete } from './confirm-delete'
import { Legend } from './legend'
import { MeasureChart, WeeklyChart } from './measure-charts'
import { MeasureDrawer, ReadingDrawer } from './measure-drawers'

type Props = { dates: string[]; weights: WeightEntry[]; profile: UserProfile | undefined }

/** The weight, the waist or a measure of their own: what is chosen in the first card is shown in both. */
export function MeasureCards({ dates, weights, profile }: Props) {
  const ownerId = useOwnerId()
  const measurements = useMeasurements()
  const [chosen, setChosen] = useState<Measure>(weight)
  const own = useMemo(() => {
    const saved = ownMeasures(measurements)
    // Without its last value a measure would vanish while someone is looking at it.
    return !isOwnMeasure(chosen) || saved.some((m) => isSameMeasure(m.name, chosen.name)) ? saved : [...saved, chosen]
  }, [measurements, chosen])
  const measure = own.find((m) => isSameMeasure(m.name, chosen.name)) ?? chosen
  const isWeight = measure.name === weight.name
  const readings = useMemo(() => (isWeight ? weightReadings(weights) : readingsOf(measurements, measure.name)), [isWeight, weights, measurements, measure.name])
  const end = dates[dates.length - 1]

  async function save(to: Measure, date: string, value: number) {
    const before = isSameMeasure(to.name, measure.name) ? readings.find((r) => r.date === date) : undefined
    const id = before?.id ?? newId()
    if (to.name === weight.name) await saveRow('weightEntries', { id, date, weightKg: value }, ownerId)
    else await saveRow('measurements', { id, date, measure: to.name, unit: to.unit, value }, ownerId)
  }

  return (
    <>
      <MeasureCard
        key={measure.name}
        dates={dates}
        readings={readings}
        measure={measure}
        own={own}
        initial={readings.at(-1)?.value ?? (isWeight ? (profile?.weightKg ?? 80) : 0)}
        onChoose={setChosen}
        onSave={save}
        onEdit={async (to) => {
          await changeMeasure(measure.name, to, ownerId)
          setChosen(to)
        }}
      >
        {isWeight && <OutdatedTargets weights={weights} profile={profile} end={end} />}
      </MeasureCard>
      <WeeklyCard key={`weekly-${measure.name}`} measure={measure} readings={readings} end={end} />
    </>
  )
}

function MeasureCard({ dates, readings, measure, own, initial, onChoose, onSave, onEdit, children }: {
  dates: string[]
  readings: Reading[]
  measure: Measure
  own: Measure[]
  initial: number
  onChoose: (measure: Measure) => void
  onSave: (measure: Measure, date: string, value: number) => Promise<void>
  onEdit: (to: Measure) => Promise<void>
  children?: React.ReactNode
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<'reading' | 'new' | 'edit' | 'delete' | null>(null)
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const series = useMemo(() => readingSeries(readings, dates), [readings, dates])
  const averages = series.average.filter((v): v is number => v != null)
  const end = dates[dates.length - 1]
  const last = readings.at(-1)
  const change = averages.length >= 2 ? averages[averages.length - 1] - averages[0] : null
  const recent = readings.slice(-5).reverse()
  const shown = readings.find((r) => r.date === pickedDate && r.date >= dates[0]) ?? last
  const shownIsLast = shown?.id === last?.id
  const shownAverage = shown ? recentAverage(readings, shownIsLast ? end : shown.date) : null

  const name = measureLabel(measure)
  const words = measure.name === weight.name ? 'weight' : 'measure'
  const amount = (value: number) => `${fixedOne(value)} ${measure.unit}`
  const table = measure.name === weight.name ? 'weightEntries' : 'measurements'

  async function note(to: Measure, date: string, value: number) {
    await onSave(to, date, value)
    toast.success(t('progress.readings.logged', { value: `${fixedOne(value)} ${to.unit}`, date: dayAndDate(date) }))
  }

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="h-9 max-w-full gap-2 text-base font-semibold" aria-label={t('progress.measures.choose', { name })} />}>
              {measure.name === weight.name ? <Weight className="size-4 text-muted-foreground" /> : <Ruler className="size-4 text-muted-foreground" />}
              <span className="truncate">{name}</span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={measure.name} onValueChange={(next: string) => onChoose([weight, waist, ...own].find((m) => m.name === next) ?? weight)}>
                {[weight, waist, ...own].map((m) => (
                  <DropdownMenuRadioItem key={m.name} value={m.name} closeOnClick className="py-2.5">
                    {measureLabel(m)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="py-2.5 pr-4" onClick={() => setOpen('new')}>
                <Plus className="size-4" /> {t('progress.measures.new')}
              </DropdownMenuItem>
              {isOwnMeasure(measure) && (
                <>
                  <DropdownMenuItem className="py-2.5 pr-4" onClick={() => setOpen('edit')}>
                    <Pencil className="size-4" /> {t('common.editNamed', { name })}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="py-2.5 pr-4" variant="destructive" onClick={() => setOpen('delete')}>
                    <Trash2 className="size-4" /> {t('common.deleteNamed', { name })}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </h2>
        <Button size="sm" variant="secondary" onClick={() => setOpen('reading')}>
          <Plus className="size-4" /> {t('progress.readings.log')}
        </Button>
      </div>

      {!shown ? (
        <p className="mt-3 text-sm text-muted-foreground">{t(measure.name === waist.name ? 'progress.measure.emptyWaist' : `progress.${words}.empty`)}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Figure value={amount(shown.value)} label={t(shownIsLast ? `progress.${words}.last` : `progress.${words}.one`)} hint={dayAndDate(shown.date)} />
            <Figure
              value={shownAverage != null ? amount(shownAverage) : '–'}
              label={t('progress.readings.average')}
              hint={t(shownAverage == null ? `progress.${words}.noRecent` : shownIsLast ? 'progress.readings.averageNow' : 'progress.readings.averageThen')}
            />
          </div>
          {averages.length > 0 && (
            <div className="mt-4">
              <MeasureChart name={name} unit={measure.unit} dates={dates} points={series.points} average={series.average} picked={shown.date} onPick={setPickedDate} />
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <Legend className="rounded-full bg-muted-foreground" label={t(`progress.${words}.legend`)} />
                <Legend className="h-0.5 w-4 bg-protein" label={t('progress.readings.legendAverage')} />
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {change != null ? t('progress.readings.change', { change: `${signedFixedOne(change)} ${measure.unit}`, count: dates.length }) : t(`progress.${words}.noChangeYet`)}
          </p>
        </>
      )}

      {children}

      {recent.length > 0 && (
        <ul className="mt-3 divide-y border-t text-sm">
          {recent.map((reading) => (
            <li key={reading.id} className="flex items-center gap-2 py-1.5">
              <span className="flex-1 text-muted-foreground first-letter:uppercase">{dayAndDate(reading.date)}</span>
              <span className="font-medium tabular-nums">{amount(reading.value)}</span>
              <Button variant="ghost" size="icon-sm" aria-label={t(`progress.${words}.delete`, { date: dayAndDate(reading.date) })} onClick={() => void deleteRow(table, reading.id)}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ReadingDrawer open={open === 'reading'} onClose={() => setOpen(null)} measure={measure} initial={initial} onSave={(date, value) => void note(measure, date, value)} />
      <MeasureDrawer
        open={open === 'new'}
        onClose={() => setOpen(null)}
        own={own}
        onSave={(created, first) => {
          onChoose(created)
          if (first) void note(created, first.date, first.value)
        }}
      />
      <MeasureDrawer open={open === 'edit'} onClose={() => setOpen(null)} editing={measure} own={own} onSave={(to) => void onEdit(to)} />
      <ConfirmDelete
        open={open === 'delete'}
        onOpenChange={(next) => !next && setOpen(null)}
        title={t('progress.measures.deleteTitle', { name })}
        description={readings.length === 0 ? t('progress.measures.deleteEmpty') : t('progress.measures.deleteDescription', { count: readings.length })}
        onConfirm={async () => {
          await deleteMeasure(measure.name)
          onChoose(weight)
        }}
      />
    </section>
  )
}

function OutdatedTargets({ weights, profile, end }: { weights: WeightEntry[]; profile: UserProfile | undefined; end: string }) {
  const { t } = useTranslation()
  const current = currentWeight(weights, end)
  const rounded = current != null ? Math.round(current * 10) / 10 : null
  if (!profile || rounded == null || profile.weightKg == null || Math.abs(rounded - profile.weightKg) < 1) return null
  const newTargets = targetsForWeight(profile, rounded)
  if (!newTargets) return null

  async function update(profile: UserProfile, weightKg: number, targets: NonNullable<typeof newTargets>) {
    await saveRow(
      'userProfiles',
      {
        ...profile,
        weightKg,
        targetKcal: targets.kcal,
        targetProteinG: targets.proteinG,
        targetCarbsG: targets.carbsG,
        targetFatG: targets.fatG,
        targetFiberG: targets.fiberG,
        targetSodiumMg: targets.sodiumMg,
      },
      profile.userId,
    )
    toast.success(t('progress.weight.recalculated', { weight: kg(weightKg), kcal: kcal(targets.kcal) }))
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-accent/60 p-3 text-sm">
      <p className="min-w-0 flex-1">
        {t('progress.weight.targetsOutdated', { weight: kg(profile.weightKg), current: kg(rounded), newKcal: kcal(newTargets.kcal), oldKcal: kcal(profile.targetKcal ?? 0) })}
      </p>
      <Button size="sm" onClick={() => void update(profile, rounded, newTargets)}>
        <RefreshCw className="size-4" /> {t('progress.weight.recalculate')}
      </Button>
    </div>
  )
}

function Figure({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground first-letter:uppercase">{hint}</div>
    </div>
  )
}

const weeksShown = 8

function WeeklyCard({ measure, readings, end }: { measure: Measure; readings: Reading[]; end: string }) {
  const { t } = useTranslation()
  const [pickedWeek, setPickedWeek] = useState<string | null>(null)
  const weeks = useMemo(() => weeklyAverages(readings, end, weeksShown), [readings, end])
  const noted = weeks.filter((week) => week.average != null)
  const shown = noted.find((week) => week.start === pickedWeek) ?? noted.at(-1)
  if (!shown || shown.average == null) return null
  const range = (start: string) => `${shortDate(start)} – ${shortDate(addDays(start, 6))}`
  const name = measureLabel(measure)
  const words = measure.name === weight.name ? 'weight' : 'measure'

  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <TrendingDown className="size-4 text-muted-foreground" /> {t('progress.weekly.title', { name })}
      </h2>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Figure
          value={`${fixedOne(shown.average)} ${measure.unit}`}
          label={shown.end >= end ? t('progress.weekly.thisWeek') : range(shown.start)}
          hint={t(`progress.${words}.fromCount`, { count: shown.count })}
        />
        <Figure
          value={shown.change != null ? `${signedFixedOne(shown.change)} ${measure.unit}` : '–'}
          label={t('progress.weekly.difference')}
          hint={shown.before ? t('progress.weekly.comparedTo', { range: range(shown.before) }) : t('progress.weekly.nothingBefore')}
        />
      </div>
      <div className="mt-4">
        <WeeklyChart name={name} unit={measure.unit} weeks={weeks} picked={shown.start} onPick={setPickedWeek} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t(`progress.${words}.weeklyHint`)}</p>
    </section>
  )
}
