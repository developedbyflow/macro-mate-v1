import { Plus } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Textarea } from '@/components/ui/textarea'
import { joinWithPrevious, splitStep, stepRow, type StepRow } from '@/lib/recipe-steps'
import { cn } from '@/lib/utils'
import { PhotoInput } from './photo'
import { StepNumber } from './step-number'

/** One field per step. Enter starts the next one, and Backspace at the beginning joins it with the one above. */
export function StepsInput({ rows, onChange }: { rows: StepRow[]; onChange: (change: (rows: StepRow[]) => StepRow[]) => void }) {
  const { t } = useTranslation()
  const list = useRef<HTMLOListElement>(null)
  /** Where the cursor goes once the changed steps are on the screen. */
  const next = useRef<{ index: number; caret: number } | null>(null)

  function focus(index: number, caret: number) {
    const field = list.current?.querySelectorAll('textarea')[index]
    field?.focus()
    field?.setSelectionRange(caret, caret)
  }

  useLayoutEffect(() => {
    if (next.current) focus(next.current.index, next.current.caret)
    next.current = null
  }, [rows])

  function write(index: number, value: string, caret: number) {
    if (value.includes('\n')) {
      const after = splitStep(rows, index, value)
      const last = index + after.length - rows.length
      next.current = { index: last, caret: Math.max(0, after[last].text.length - (value.length - caret)) }
      onChange(() => after)
    } else onChange((all) => all.with(index, { ...all[index], text: value }))
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>, index: number) {
    const { selectionStart, selectionEnd, value } = e.currentTarget
    if (selectionStart !== selectionEnd) return
    if (e.key === 'Backspace' && selectionStart === 0) {
      const joined = joinWithPrevious(rows, index)
      if (!joined) return
      e.preventDefault()
      next.current = { index: index - 1, caret: rows[index - 1].text.length }
      onChange(() => joined)
    } else if (e.key === 'ArrowUp' && selectionStart === 0 && index > 0) {
      e.preventDefault()
      focus(index - 1, rows[index - 1].text.length)
    } else if (e.key === 'ArrowDown' && selectionStart === value.length && index < rows.length - 1) {
      e.preventDefault()
      focus(index + 1, 0)
    }
  }

  return (
    <div className="rounded-xl border bg-card">
      <ol ref={list} className="divide-y">
        {rows.map((row, index) => (
          <li key={row.key} className="flex items-start gap-2 p-2">
            <StepNumber number={index + 1} className={cn('mt-1.5', !row.text && 'bg-muted text-muted-foreground')} />
            <Textarea
              rows={1}
              value={row.text}
              aria-label={t('recipes.form.step', { number: index + 1 })}
              placeholder={index === 0 ? t('recipes.form.stepPlaceholder') : t('recipes.form.nextStepPlaceholder', { number: index + 1 })}
              onChange={(e) => write(index, e.target.value, e.target.selectionStart)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className="min-h-9 flex-1 resize-none border-transparent px-2 py-1.5 placeholder-shown:border-input dark:bg-transparent"
            />
            <PhotoInput
              small
              value={row.photoId}
              label={t('recipes.form.stepPhoto', { number: index + 1 })}
              onChange={(photoId) => onChange((all) => all.map((r) => (r.key === row.key ? { ...r, photoId } : r)))}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => {
          next.current = { index: rows.length, caret: 0 }
          onChange((all) => [...all, stepRow()])
        }}
        className="flex w-full items-center gap-2 border-t px-4 py-2.5 text-sm font-medium text-primary"
      >
        <Plus className="size-4" /> {t('recipes.form.addStep')}
      </button>
    </div>
  )
}
