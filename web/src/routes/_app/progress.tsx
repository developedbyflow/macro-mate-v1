import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronRight, Droplet, Flame, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { UserProfile, WeightEntry } from '@/api/types'
import { Legend } from '@/components/app/legend'
import { MeasureCards } from '@/components/app/measure-cards'
import { PageHeader } from '@/components/app/page-header'
import { KcalBars } from '@/components/app/progress-charts'
import { useFoodsById, useJournalBetween, useProfile, useVariantsById, useWeightEntries } from '@/hooks/use-data'
import i18n from '@/i18n'
import { addDays, dayAndDate, longDate, shortDate, today } from '@/lib/dates'
import { kcal, kg, num, perWeek, signedKg } from '@/lib/format'
import { goalProgress } from '@/lib/goals'
import { weightReadings } from '@/lib/measures'
import type { Nutrients } from '@/lib/nutrition'
import { carbsByGlycemicGrade, dailyTotals, dateRange, recentAverage, streak, summarize } from '@/lib/progress'
import { targetFromProfile } from '@/lib/targets'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/_app/progress')({
  component: ProgressPage,
})

const periods = [7, 30, 90] as const
type Period = (typeof periods)[number]

function ProgressPage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>(30)
  const end = today()
  const dates = useMemo(() => dateRange(end, period), [end, period])

  const profile = useProfile()
  const foods = useFoodsById()
  const variants = useVariantsById()
  const weights = useWeightEntries()
  const recentJournal = useJournalBetween(addDays(end, -89), end)

  const target = targetFromProfile(profile)
  const entries = useMemo(() => recentJournal.filter((e) => e.date >= dates[0]), [recentJournal, dates])
  const days = useMemo(() => dailyTotals(entries, dates), [entries, dates])
  const stats = useMemo(() => summarize(days, target), [days, target])
  const glycemic = useMemo(() => carbsByGlycemicGrade(entries, foods, variants), [entries, foods, variants])
  const loggedDates = useMemo(() => new Set(recentJournal.map((e) => e.date)), [recentJournal])

  return (
    <>
      <PageHeader title={t('nav.progress')} subtitle={stats ? t('progress.loggedOfPeriod', { logged: stats.logged, count: period }) : undefined} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-8 lg:mx-0 lg:max-w-none lg:px-8">
        <GoalCard profile={profile} weights={weights} />

        <div className="flex gap-1.5">
          {periods.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                period === p ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {t('progress.period', { count: p })}
            </button>
          ))}
        </div>

        {stats ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric label={t('progress.metrics.averagePerDay')} value={`${kcal(stats.avg.kcal)} kcal`} hint={target ? differenceText(stats.avg.kcal - target.kcal) : t('progress.metrics.fromLoggedDays', { count: stats.logged })} />
              <Metric label={t('progress.metrics.highestDay')} value={`${kcal(stats.highest.n.kcal)} kcal`} hint={shortDate(stats.highest.date)} />
              <Metric label={t('progress.metrics.lowestDay')} value={`${kcal(stats.lowest.n.kcal)} kcal`} hint={shortDate(stats.lowest.date)} />
              <Metric
                label={t('progress.metrics.daysInTarget')}
                value={stats.inTarget != null ? t('progress.metrics.inTargetOfLogged', { inTarget: stats.inTarget, logged: stats.logged }) : '—'}
                hint={stats.inTarget != null ? t('progress.metrics.percentOfLogged', { percent: Math.round((stats.inTarget / stats.logged) * 100) }) : t('progress.metrics.setTargets')}
              />
            </div>

            <section className="rounded-2xl border bg-card p-4">
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <h2 className="mr-auto font-semibold">{t('progress.kcalChart.title')}</h2>
                <Legend className="bg-primary" label={t('progress.kcalChart.onOrUnder')} />
                <Legend className="bg-kcal" label={t('progress.kcalChart.over')} />
              </div>
              <KcalBars days={days} target={target?.kcal ?? null} />
            </section>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
            {t('progress.empty', { count: period })}
          </p>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {stats && <MacroAverages avg={stats.avg} target={target} proteinDays={stats.proteinDays} logged={stats.logged} />}
          {stats && <GlycemicCard share={glycemic} />}
          <MeasureCards dates={dates} weights={weights} profile={profile} />
          <StreakCard loggedDates={loggedDates} end={end} />
        </div>
      </main>
    </>
  )
}

function GoalCard({ profile, weights }: { profile: UserProfile | undefined; weights: WeightEntry[] }) {
  const { t } = useTranslation()
  if (!profile) return null
  const progress = goalProgress(profile, weights, today())

  if (!progress) {
    return (
      <Link to="/profile" className="flex items-center gap-3 rounded-2xl border border-dashed bg-card p-4 text-sm transition-colors hover:bg-muted">
        <Target className="size-5 shrink-0 text-primary" />
        <span className="flex-1">
          {profile.goal === 'maintain' ? t('progress.goal.maintainHint') : t('progress.goal.setGoalHint')}
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    )
  }

  const change = progress.current - progress.start
  const average = recentAverage(weightReadings(weights), today())
  const last = weights.at(-1)
  const nowKey = average != null ? 'progress.goal.average' : last ? 'progress.goal.lastWeighIn' : 'progress.goal.current'
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Target className="size-4 text-muted-foreground" /> {t('progress.goal.title', { weight: kg(progress.goal) })}
        </h2>
        <Link to="/profile" className="text-sm font-medium text-primary hover:underline">
          {t('progress.goal.change')}
        </Link>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{kg(progress.start)}</span>
        <span className="font-semibold tabular-nums">
          {t('progress.goal.progress', {
            change: signedKg(change),
            total: kg(progress.total),
            percent: Math.round(progress.fraction * 100),
          })}
        </span>
        <span className="text-muted-foreground">{kg(progress.goal)}</span>
      </div>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress.fraction * 100}%` }} />
      </div>

      {progress.reached ? (
        <p className="mt-3 text-sm">
          <Trans i18nKey="progress.goal.reached" values={{ weight: kg(progress.goal) }} components={{ strong: <strong /> }} />
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm">
            <Trans i18nKey={nowKey} values={{ current: kg(progress.current), remaining: kg(progress.remaining) }} components={{ strong: <strong /> }} />
          </p>
          {average != null && last && kg(average) !== kg(last.weightKg) && (
            <p className="mt-1 text-sm text-muted-foreground">{t('progress.goal.whyAverage', { weight: kg(last.weightKg), date: dayAndDate(last.date) })}</p>
          )}
          <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
            {progress.plannedEnd && (
              <li>{t('progress.goal.plannedEnd', { rate: perWeek(progress.plannedRate), date: longDate(progress.plannedEnd) })}</li>
            )}
            <li>
              {progress.actualRate == null
                ? t('progress.goal.actualPending')
                : progress.actualEnd
                  ? t('progress.goal.actualEnd', { rate: perWeek(progress.actualRate), date: longDate(progress.actualEnd) })
                  : t('progress.goal.wrongDirection', { rate: perWeek(Math.abs(progress.actualRate)) })}
            </li>
          </ul>
        </>
      )}
    </section>
  )
}

function differenceText(difference: number) {
  if (Math.abs(difference) < 1) return i18n.t('progress.metrics.onTarget')
  return difference < 0 ? i18n.t('progress.metrics.underTarget', { kcal: kcal(-difference) }) : i18n.t('progress.metrics.overTarget', { kcal: kcal(difference) })
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl bg-muted/60 px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</div>
    </div>
  )
}

const macroRows = [
  { key: 'proteinG', label: 'nutrients.protein', unit: 'g', color: 'bg-protein' },
  { key: 'carbsG', label: 'nutrients.carbs', unit: 'g', color: 'bg-carbs' },
  { key: 'fatG', label: 'nutrients.fat', unit: 'g', color: 'bg-fat' },
  { key: 'fiberG', label: 'nutrients.fiber', unit: 'g', color: 'bg-fiber' },
  { key: 'sodiumMg', label: 'nutrients.sodium', unit: 'mg', color: 'bg-sodium' },
] as const

function MacroAverages({ avg, target, proteinDays, logged }: { avg: Nutrients; target: Partial<Nutrients> | null; proteinDays: number | null; logged: number }) {
  const { t } = useTranslation()
  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="mb-3 font-semibold">{t('progress.macros.title')}</h2>
      <div className="space-y-3">
        {macroRows.map((row) => {
          const goal = target?.[row.key]
          return (
            <div key={row.key} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="text-muted-foreground">{t(row.label)}</span>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full', row.color)} style={{ width: `${goal ? Math.min(100, (avg[row.key] / goal) * 100) : 0}%` }} />
              </div>
              <span className="text-right tabular-nums">
                {num(avg[row.key])}
                {goal ? ` / ${num(goal)}` : ''} {row.unit}
              </span>
            </div>
          )
        })}
      </div>
      {proteinDays != null && (
        <p className="mt-3 text-xs text-muted-foreground">{t('progress.macros.proteinDays', { days: proteinDays, count: logged })}</p>
      )}
    </section>
  )
}

function GlycemicCard({ share }: { share: ReturnType<typeof carbsByGlycemicGrade> }) {
  const { t } = useTranslation()
  const total = share.A + share.B + share.C + share.unknown
  const parts = [
    { key: 'A', value: share.A, color: 'bg-grade-a', label: t('progress.glycemic.grade', { grade: 'A' }) },
    { key: 'B', value: share.B, color: 'bg-grade-b', label: t('progress.glycemic.grade', { grade: 'B' }) },
    { key: 'C', value: share.C, color: 'bg-grade-c', label: t('progress.glycemic.grade', { grade: 'C' }) },
    { key: 'unknown', value: share.unknown, color: 'bg-muted-foreground/40', label: t('progress.glycemic.ungraded') },
  ].filter((p) => p.value > 0)

  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <Droplet className="size-4 text-muted-foreground" /> {t('progress.glycemic.title')}
      </h2>
      {total === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t('progress.glycemic.empty')}</p>
      ) : (
        <>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full">
            {parts.map((p) => (
              <div key={p.key} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {parts.map((p) => (
              <span key={p.key} className="flex items-center gap-1.5">
                <span className={cn('size-2.5 rounded-sm', p.color)} />
                {p.label}: {Math.round((p.value / total) * 100)}%
              </span>
            ))}
          </div>
          {share.topC.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">{t('progress.glycemic.topC', { foods: share.topC.map((c) => `${c.name} (${num(c.carbsG)} g)`).join(', ') })}</p>
          )}
        </>
      )}
    </section>
  )
}

function StreakCard({ loggedDates, end }: { loggedDates: Set<string>; end: string }) {
  const { t } = useTranslation()
  const count = streak(loggedDates, end)
  const lastDays = dateRange(end, 30)
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Flame className="size-4 text-muted-foreground" /> {t('progress.streak.title')}
        </h2>
        <span className="text-sm font-medium text-primary">{t('progress.streak.inARow', { count })}</span>
      </div>
      <div className="mt-3 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
        {lastDays.map((date) => (
          <span key={date} title={shortDate(date)} className={cn('aspect-square rounded-[3px] border', loggedDates.has(date) ? 'border-primary bg-primary' : 'bg-muted/50')} />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('progress.streak.legend')}</p>
    </section>
  )
}
