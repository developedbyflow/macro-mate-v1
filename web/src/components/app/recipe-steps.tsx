import { RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Recipe } from '@/api/types'
import { stepId, useCooking } from '@/lib/cooking'
import { stepsOf } from '@/lib/recipe-steps'
import { cn } from '@/lib/utils'
import { Photo } from './photo'
import { StepNumber } from './step-number'

/** The steps of a recipe. A tap crosses one out while you cook. */
export function RecipeSteps({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation()
  const { done, toggle, restart } = useCooking(recipe.id)
  const steps = stepsOf(recipe)
  const started = steps.some((step, index) => done.includes(stepId(index, step.text)))

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{t('recipes.instructions')}</h2>
        {started ? (
          <button type="button" onClick={restart} className="-my-1 flex items-center gap-1 rounded-md py-1 text-xs font-medium text-primary">
            <RotateCcw className="size-3.5" /> {t('recipes.detail.restart')}
          </button>
        ) : (
          steps.length > 0 && <span className="text-xs text-muted-foreground">{t('recipes.detail.tickHint')}</span>
        )}
      </div>
      {steps.length > 0 ? (
        <ol className="space-y-1">
          {steps.map((step, index) => {
            const id = stepId(index, step.text)
            const ticked = done.includes(id)
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={ticked}
                  onClick={() => toggle(id)}
                  className="flex w-full gap-3 rounded-lg py-1.5 text-left text-sm leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <StepNumber number={index + 1} done={ticked} />
                  <span className={cn('pt-0.5', ticked && 'text-muted-foreground line-through')}>{step.text}</span>
                </button>
                {step.photoId && (
                  <div className="pt-1 pb-2 pl-9">
                    <Photo id={step.photoId} className={cn('aspect-[4/3] w-full max-w-sm rounded-xl transition-opacity', ticked && 'opacity-40')} />
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">{t('recipes.detail.notWritten')}</p>
      )}
    </section>
  )
}
