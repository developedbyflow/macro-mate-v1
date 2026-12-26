import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  active: boolean
  disabled?: boolean
  onClick: () => void
  icon: LucideIcon
  label: string
  activeClass: string
}

export function ToggleTile({ active, disabled, onClick, icon: Icon, label, activeClass }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={cn('flex flex-col items-center gap-1 rounded-xl border bg-card py-3 text-xs font-medium text-muted-foreground transition-colors active:bg-muted', active && activeClass)}
    >
      <Icon className="size-5" />
      {label}
    </button>
  )
}
