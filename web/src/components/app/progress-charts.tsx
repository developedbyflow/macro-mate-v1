import { useTranslation } from 'react-i18next'
import { shortDate } from '@/lib/dates'
import { kcal } from '@/lib/format'
import type { DayTotal } from '@/lib/progress'
import { cn } from '@/lib/utils'

function axisDates(dates: string[]) {
  if (dates.length <= 2) return dates
  return [dates[0], dates[Math.floor((dates.length - 1) / 2)], dates[dates.length - 1]]
}

export function DateAxis({ dates }: { dates: string[] }) {
  return (
    <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
      {axisDates(dates).map((date) => (
        <span key={date}>{shortDate(date)}</span>
      ))}
    </div>
  )
}

export function KcalBars({ days, target }: { days: DayTotal[]; target: number | null }) {
  const { t } = useTranslation()
  const top = Math.max(target ?? 0, ...days.map((d) => d.n?.kcal ?? 0)) * 1.1 || 1
  return (
    <div>
      <div className="relative h-44">
        {target != null && (
          <div className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-muted-foreground/70" style={{ bottom: `${(target / top) * 100}%` }}>
            <span className="absolute right-0 bottom-0.5 rounded bg-card/90 px-1 text-[11px] text-muted-foreground tabular-nums">{t('progress.kcalChart.target', { kcal: kcal(target) })}</span>
          </div>
        )}
        <div className={cn('flex h-full items-end', days.length > 40 ? 'gap-px' : 'gap-1')}>
          {days.map((day) => {
            const over = target != null && day.n != null && day.n.kcal > target * 1.1
            return (
              <div key={day.date} className="flex h-full min-w-0 flex-1 items-end justify-center" title={day.n ? `${shortDate(day.date)}: ${kcal(day.n.kcal)} kcal` : t('progress.kcalChart.notLogged', { date: shortDate(day.date) })}>
                {day.n ? (
                  <div className={cn('w-full max-w-8 rounded-t-[3px]', over ? 'bg-kcal' : 'bg-primary')} style={{ height: `${(day.n.kcal / top) * 100}%` }} />
                ) : (
                  <div className="h-1 w-full max-w-8 rounded-full bg-muted" />
                )}
              </div>
            )
          })}
        </div>
      </div>
      <DateAxis dates={days.map((d) => d.date)} />
    </div>
  )
}
