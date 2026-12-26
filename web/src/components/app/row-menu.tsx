import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

type Props = {
  name: string
  editLink: ReactElement
  onDelete: () => void
  className?: string
}

/** On a phone there is no room for an edit and a delete button on each item of a list. */
export function RowMenu({ name, editLink, onDelete, className }: Props) {
  const { t } = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className={cn('text-muted-foreground', className)} aria-label={t('common.options', { name })} />}>
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="py-2.5 pr-4" render={editLink}>
          <Pencil className="size-4" /> {t('common.edit')}
        </DropdownMenuItem>
        <DropdownMenuItem className="py-2.5 pr-4" variant="destructive" onClick={onDelete}>
          <Trash2 className="size-4" /> {t('common.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
