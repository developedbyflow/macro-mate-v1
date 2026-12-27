import { cn } from './utils'

/** For the stepper of a number and the one of teaspoons. */
export function stepperStyles(size: 'sm' | 'md') {
  return {
    box: cn('inline-flex items-center overflow-hidden rounded-lg border border-input bg-card', size === 'sm' ? 'h-8' : 'h-10'),
    button: cn(
      'flex shrink-0 items-center justify-center self-stretch text-muted-foreground transition-colors active:bg-muted disabled:opacity-40',
      size === 'sm' ? 'w-8' : 'w-10',
    ),
  }
}
