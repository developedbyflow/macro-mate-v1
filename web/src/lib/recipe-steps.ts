import type { Recipe } from '@/api/types'

export type Step = { text: string; photoId: string | null }

/** A step while it is being written. {@code key} stays the same when the steps around it move. */
export type StepRow = Step & { key: number }

/** "2. " or "- " in front of a step. "2.5 kg" is not the number of a step. */
const prefix = /^\s*(?:\d+\s*[.)](?!\d)|[-•*](?=\s|$))\s*/

/** One step per line, without the numbers and bullets the AI or a pasted list put in front. */
export function recipeSteps(instructions: string) {
  return instructions
    .split('\n')
    .map((step) => step.replace(prefix, '').trim())
    .filter(Boolean)
}

export function stepsOf(recipe: Pick<Recipe, 'instructions' | 'stepPhotos'>): Step[] {
  return recipeSteps(recipe.instructions).map((text, i) => ({ text, photoId: recipe.stepPhotos?.find((p) => p.step === i)?.photoId ?? null }))
}

/** How the recipe keeps the steps: the empty ones are left out. */
export function stepsToSave(steps: Step[]): Pick<Recipe, 'instructions' | 'stepPhotos'> {
  const written = steps.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text)
  return {
    instructions: written.map((s) => s.text).join('\n'),
    stepPhotos: written.flatMap(({ photoId }, step) => (photoId ? [{ step, photoId }] : [])),
  }
}

let lastKey = 0

export function stepRow(step: Step = { text: '', photoId: null }): StepRow {
  return { ...step, key: ++lastKey }
}

/** Every line after the first becomes a step of its own, so Enter and a pasted list both work. The photo stays with the text it had. */
export function splitStep(rows: StepRow[], index: number, value: string): StepRow[] {
  const { photoId, key } = rows[index]
  const [first, ...rest] = value.split('\n').map((line) => line.replace(prefix, '').trimStart())
  const added = rest.map((text) => stepRow({ text, photoId: null }))
  if (!first && added.length === 1 && added[0].text) added[0].photoId = photoId
  return rows.toSpliced(index, 1, { key, text: first, photoId: added.some((row) => row.photoId) ? null : photoId }, ...added)
}

/** Null when there is nothing above, or when both have a photo and one would be lost. */
export function joinWithPrevious(rows: StepRow[], index: number): StepRow[] | null {
  const above = rows[index - 1]
  const row = rows[index]
  if (!above || (above.photoId && row.photoId)) return null
  return rows.toSpliced(index - 1, 2, { ...above, text: above.text + row.text, photoId: above.photoId ?? row.photoId })
}
