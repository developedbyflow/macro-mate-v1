import { Search, X } from 'lucide-react'
import { useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type Props = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
  ref?: RefObject<HTMLInputElement | null>
}

export function SearchInput({ value, onChange, placeholder, className, ref }: Props) {
  const { t } = useTranslation()
  const own = useRef<HTMLInputElement>(null)
  const input = ref ?? own

  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input ref={input} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 px-9" />
      {value && (
        <button
          type="button"
          aria-label={t('common.clearSearch')}
          title={t('common.clearSearch')}
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
