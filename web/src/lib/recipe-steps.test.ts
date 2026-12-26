import { describe, expect, it } from 'vitest'
import { joinWithPrevious, recipeSteps, splitStep, stepRow, stepsOf, stepsToSave, type StepRow } from './recipe-steps'

const row = (text: string, photoId: string | null = null) => stepRow({ text, photoId })
const shown = (rows: StepRow[] | null) => rows?.map((r) => (r.photoId ? `${r.text} [${r.photoId}]` : r.text))

describe('recipeSteps', () => {
  it('drops the numbers and bullets DeepSeek sometimes adds', () => {
    expect(recipeSteps('1. Fierbe orezul.\n2) Taie puiul.\n\n- Servește.')).toEqual(['Fierbe orezul.', 'Taie puiul.', 'Servește.'])
  })

  it('keeps numbers that are part of the step', () => {
    expect(recipeSteps('Coace 20 de minute.\n200 g de iaurt se amestecă.\n2.5 kg de cartofi se curăță.')).toEqual([
      'Coace 20 de minute.',
      '200 g de iaurt se amestecă.',
      '2.5 kg de cartofi se curăță.',
    ])
  })
})

describe('the photos of the steps', () => {
  it('stay with their step when the empty ones are left out', () => {
    const saved = stepsToSave([row('Taie'), row(' '), row('Fierbe ', 'poza')])
    expect(saved).toEqual({ instructions: 'Taie\nFierbe', stepPhotos: [{ step: 1, photoId: 'poza' }] })
    expect(stepsOf(saved)).toEqual([
      { text: 'Taie', photoId: null },
      { text: 'Fierbe', photoId: 'poza' },
    ])
    expect(stepsOf({ instructions: 'Taie', stepPhotos: null })).toEqual([{ text: 'Taie', photoId: null }])
  })
})

describe('writing the steps', () => {
  it('starts a new step on Enter', () => {
    expect(shown(splitStep([row('Taie', 'a'), row('Pune')], 0, 'Taie\n'))).toEqual(['Taie [a]', '', 'Pune'])
    expect(shown(splitStep([row('Taie si fierbe')], 0, 'Taie\n si fierbe'))).toEqual(['Taie', 'si fierbe'])
    expect(shown(splitStep([row('Taie', 'a')], 0, '\nTaie'))).toEqual(['', 'Taie [a]'])
  })

  it('makes a step of every pasted line', () => {
    expect(shown(splitStep([row(''), row('Pune')], 0, '1. Taie\n2. Fierbe\n- Sare'))).toEqual(['Taie', 'Fierbe', 'Sare', 'Pune'])
  })

  it('joins a step with the one above, but never drops a photo', () => {
    expect(shown(joinWithPrevious([row('Taie'), row('', 'a')], 1))).toEqual(['Taie [a]'])
    expect(joinWithPrevious([row('Taie', 'a'), row('Fierbe', 'b')], 1)).toBeNull()
    expect(joinWithPrevious([row('Taie')], 0)).toBeNull()
  })
})
