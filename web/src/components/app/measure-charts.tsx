import type { KeyboardEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { DateAxis } from '@/components/app/progress-charts'
import { dayAndDate, shortDate } from '@/lib/dates'
import { fixedOne, signedFixedOne } from '@/lib/format'
import type { WeekAverage } from '@/lib/progress'
import { cn } from '@/lib/utils'

type Mark = { key: string; x: number; value: number; text: string; label?: 'above' | 'below' }

function scaleFor(values: number[]) {
  const low = Math.floor(Math.min(...values) - 0.5)
  const high = Math.ceil(Math.max(...values) + 0.5)
  return { low, high, bottom: (value: number) => ((value - low) / (high - low)) * 100 }
}

function Plot({ marks, line, bottom, picked, onPick, label, dotClassName }: {
  marks: Mark[]
  line: { x: number; value: number }[]
  bottom: (value: number) => number
  picked: string | null
  onPick: (key: string) => void
  label: string
  dotClassName: string
}) {
  const index = marks.findIndex((mark) => mark.key === picked)
  const current = marks[index]

  function pickNearest(event: PointerEvent<HTMLDivElement>) {
    if (marks.length === 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * 100
    onPick(marks.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).key)
  }

  function move(event: KeyboardEvent) {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const next = marks[index + step]
    if (step === 0 || !next) return
    event.preventDefault()
    onPick(next.key)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={Math.max(1, marks.length)}
      aria-valuenow={index + 1}
      aria-valuetext={current?.text}
      onPointerDown={pickNearest}
      onPointerMove={pickNearest}
      onKeyDown={move}
      className="relative h-40 cursor-pointer touch-pan-y rounded-md outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {current && <span className="absolute inset-y-0 w-px bg-border" style={{ left: `${current.x}%` }} />}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <polyline points={line.map((p) => `${p.x},${100 - bottom(p.value)}`).join(' ')} fill="none" className="stroke-protein" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {marks.map((mark) => (
        <span
          key={mark.key}
          className={cn('absolute -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card', dotClassName, mark.key === picked && 'z-10 size-3.5 bg-foreground')}
          style={{ left: `${mark.x}%`, bottom: `${bottom(mark.value)}%` }}
        />
      ))}
      {marks.map((mark) =>
        mark.label ? (
          <span
            key={mark.key}
            className={cn('pointer-events-none absolute z-10 -translate-x-1/2 text-[11px] font-medium tabular-nums', mark.label === 'above' ? '-translate-y-2.5' : 'translate-y-[calc(100%+0.625rem)]')}
            style={{ left: `${mark.x}%`, bottom: `${bottom(mark.value)}%` }}
          >
            {fixedOne(mark.value)}
          </span>
        ) : null,
      )}
    </div>
  )
}

export function MeasureChart({ name, unit, dates, points, average, picked, onPick }: {
  name: string
  unit: string
  dates: string[]
  points: (number | null)[]
  average: (number | null)[]
  picked: string | null
  onPick: (date: string) => void
}) {
  const { t } = useTranslation()
  const x = (i: number) => (dates.length === 1 ? 50 : (i / (dates.length - 1)) * 100)
  const line = average.flatMap((value, i) => (value == null ? [] : [{ x: x(i), value }]))
  const noted = points.flatMap((value, i) => (value == null ? [] : [{ key: dates[i], x: x(i), value, underAverage: value < (average[i] ?? value) }]))
  if (line.length === 0) return null

  const { low, high, bottom } = scaleFor([...line, ...noted].map((p) => p.value))
  const highest = noted.reduce<(typeof noted)[number] | null>((a, b) => (a && a.value >= b.value ? a : b), null)
  const lowest = noted.reduce<(typeof noted)[number] | null>((a, b) => (a && a.value <= b.value ? a : b), null)

  function labelOf(point: (typeof noted)[number]) {
    if (dates.length <= 7) return point.underAverage ? 'below' : 'above'
    if (point === highest) return 'above'
    return point === lowest && lowest.value !== highest?.value ? 'below' : undefined
  }

  return (
    <div className="flex gap-2">
      <div className="flex h-40 flex-col justify-between text-[11px] leading-none text-muted-foreground tabular-nums">
        <span>{high}</span>
        <span>{low}</span>
      </div>
      <div className="min-w-0 flex-1 px-3">
        <Plot
          marks={noted.map((p) => ({ ...p, text: `${dayAndDate(p.key)}: ${fixedOne(p.value)} ${unit}`, label: labelOf(p) }))}
          line={line}
          bottom={bottom}
          picked={picked}
          onPick={onPick}
          label={t('progress.readings.chart', { name })}
          dotClassName={cn('bg-muted-foreground', dates.length > 40 ? 'size-2' : 'size-2.5')}
        />
        <DateAxis dates={dates} />
      </div>
    </div>
  )
}

export function WeeklyChart({ name, unit, weeks, picked, onPick }: { name: string; unit: string; weeks: WeekAverage[]; picked: string | null; onPick: (start: string) => void }) {
  const { t } = useTranslation()
  const marks = weeks.flatMap((week, i) =>
    week.average == null
      ? []
      : [{ key: week.start, x: ((i + 0.5) / weeks.length) * 100, value: week.average, text: `${shortDate(week.start)} – ${shortDate(week.end)}: ${fixedOne(week.average)} ${unit}`, label: 'above' as const }],
  )
  if (marks.length === 0) return null

  return (
    <div>
      <Plot
        marks={marks}
        line={marks}
        bottom={scaleFor(marks.map((m) => m.value)).bottom}
        picked={picked}
        onPick={onPick}
        label={t('progress.weekly.title', { name })}
        dotClassName="size-2.5 bg-protein"
      />
      <div className="mt-1.5 flex text-center text-[11px] tabular-nums">
        {weeks.map((week) => (
          <div key={week.start} className="min-w-0 flex-1">
            <div className={cn('whitespace-nowrap', week.start === picked ? 'font-medium' : 'text-muted-foreground')}>{shortDate(week.start)}</div>
            <div className="font-medium">{week.change == null ? '–' : signedFixedOne(week.change)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
