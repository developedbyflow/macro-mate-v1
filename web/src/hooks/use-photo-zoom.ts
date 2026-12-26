import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

/** So that moving the mouse across a list doesn't open every photo on the way. */
const hoverDelay = 200
/** Longer than a tap, which opens the food. */
const pressDelay = 300
/** How far a finger may slip, in px, before it counts as moving away. */
const slip = 10

/** Where the photo is on the screen, or null when a finger holds it: then the larger one goes in the middle. */
export type PhotoZoom = { anchor: DOMRect | null }

/** Shows a photo larger while the mouse is over it or a finger is held on it. */
export function usePhotoZoom() {
  const [zoom, setZoom] = useState<PhotoZoom | null>(null)
  const timer = useRef(0)
  const start = useRef({ x: 0, y: 0 })
  const held = useRef(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function close() {
    window.clearTimeout(timer.current)
    setZoom(null)
  }

  return {
    zoom,
    handlers: {
      onPointerEnter(e: PointerEvent<HTMLElement>) {
        if (e.pointerType !== 'mouse') return
        const photo = e.currentTarget
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setZoom({ anchor: photo.getBoundingClientRect() }), hoverDelay)
      },
      onPointerDown(e: PointerEvent<HTMLElement>) {
        held.current = false
        if (e.pointerType === 'mouse') return
        start.current = { x: e.clientX, y: e.clientY }
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          held.current = true
          setZoom({ anchor: null })
        }, pressDelay)
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        if (e.pointerType === 'mouse' || held.current) return
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > slip) window.clearTimeout(timer.current)
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        if (e.pointerType !== 'mouse') close()
      },
      onPointerLeave: close,
      onPointerCancel: close,
      /** Letting go after a long press must not open the food. */
      onClick(e: MouseEvent<HTMLElement>) {
        if (held.current) {
          e.preventDefault()
          e.stopPropagation()
        }
        held.current = false
        close()
      },
      /** On a phone the browser opens its own menu for a photo held down. */
      onContextMenu(e: MouseEvent<HTMLElement>) {
        if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') e.preventDefault()
      },
    },
  }
}
