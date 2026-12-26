import { useSyncExternalStore } from 'react'
import { today } from './dates'

/** The steps ticked while cooking. Only on this device and only for today, so tomorrow the recipe starts clean. */
type Cooking = { date: string; done: Record<string, string[]> }

const storageKey = 'macromate.cooking'
const none: string[] = []
const listeners = new Set<() => void>()
let cooking: Cooking | null = null

function read(): Cooking {
  if (!cooking) {
    try {
      cooking = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Cooking | null
    } catch {
      // Without storage the ticks last until the app is closed.
    }
  }
  if (cooking?.date !== today()) cooking = { date: today(), done: {} }
  return cooking
}

function write(recipeId: string, done: string[]) {
  cooking = { date: today(), done: { ...read().done, [recipeId]: done } }
  try {
    localStorage.setItem(storageKey, JSON.stringify(cooking))
  } catch {
    // See above.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The text is part of the id, so a step changed meanwhile is not ticked any more. */
export const stepId = (index: number, text: string) => `${index}:${text}`

export function useCooking(recipeId: string) {
  const ticked = () => read().done[recipeId] ?? none
  const done = useSyncExternalStore(subscribe, ticked)
  return {
    done,
    // Reads them again, so two quick taps both count.
    toggle: (id: string) => write(recipeId, ticked().includes(id) ? ticked().filter((x) => x !== id) : [...ticked(), id]),
    restart: () => write(recipeId, none),
  }
}
