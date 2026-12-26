import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function StepNumber({ number, done, className }: { number: number; done?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        done ? 'bg-primary text-primary-foreground' : 'bg-accent text-accent-foreground',
        className,
      )}
    >
      {done ? <Check className="size-3.5" /> : number}
    </span>
  )
}
