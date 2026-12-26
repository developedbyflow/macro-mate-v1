import { ChevronDown, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A choice that is on or off, in a row of them above a list or in a form. */
/** Next to the chips of the variants. */
export const addVariantStyle =
  'flex h-7 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

export function Chip({ active, disabled, onClick, children }: { active: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground',
      )}
    >
      {children}
    </button>
  )
}

type FilterSelectProps<T extends string> = {
  icon: LucideIcon
  label: string
  all: string
  options: { value: T; label: string }[]
  value?: T
  onChange: (value?: T) => void
}

export function FilterSelect<T extends string>({ icon: Icon, label, all, options, value, onChange }: FilterSelectProps<T>) {
  return (
    <label
      className={cn(
        'relative flex shrink-0 cursor-pointer items-center gap-1 rounded-full border py-1 pr-6 pl-3 text-xs font-medium whitespace-nowrap transition-colors',
        value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground',
      )}
    >
      <Icon className="size-3.5" />
      <select aria-label={label} value={value ?? ''} onChange={(e) => onChange((e.target.value as T) || undefined)} className="cursor-pointer appearance-none bg-transparent outline-none">
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3" />
    </label>
  )
}
