import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from "react"

export type CanonicalTriggerHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
  onLostPointerCapture: () => void
  onClick: (event: ReactMouseEvent<HTMLElement>) => void
  onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void
  onDragStart: (event: React.DragEvent<HTMLElement>) => void
}
export type UseCanonicalRadialMenuOptions = {
  isOpen: boolean
  openAt: (point?: { x: number; y: number }) => void
  close: () => void
  run: (index: number) => void
  activeIndex: number
  itemCount: number
  onActiveIndexChange?: (index: number) => void
  onPrimaryClick?: () => void
  freeze?: () => void
  unfreeze?: () => void
  triggerRef?: React.RefObject<HTMLElement | null>
  scope?: string
}

/** Attach the returned handlers to any existing React button via {...triggerHandlers}.
 * Native pages can render that button inside a React root and spread the same handlers.
 */
export function useCanonicalRadialMenu(options: UseCanonicalRadialMenuOptions): CanonicalTriggerHandlers {
  const opts = useRef(options); opts.current = options
  const pointerId = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const consumed = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const clearTimer = useCallback(() => { window.clearTimeout(timer.current); timer.current = undefined }, [])
  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const o = opts.current
    if (!event.isPrimary || o.isOpen || (event.pointerType === "mouse" && event.button !== 0)) return
    o.freeze?.(); pointerId.current = event.pointerId; origin.current = { x: event.clientX, y: event.clientY }; consumed.current = false
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture can be unavailable */ }
    clearTimer(); timer.current = window.setTimeout(() => { consumed.current = true; o.openAt(origin.current ?? undefined) }, 480)
  }, [clearTimer])
  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (pointerId.current !== event.pointerId) return
    const o = opts.current
    if (!o.isOpen && origin.current && Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 14) { clearTimer(); return }
    if (o.isOpen) { const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-recommendation-index]"); if (target) { const i = Number(target.dataset.recommendationIndex); if (Number.isInteger(i)) { o.onActiveIndexChange?.(i); const node = target as HTMLElement; node.dataset.active = "true"; node.focus({ preventScroll: true }) } } }
  }, [clearTimer])
  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (pointerId.current !== event.pointerId) return
    clearTimer(); const o = opts.current
    if (o.isOpen) { const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-recommendation-index]"); if (target) o.run(Number(target.dataset.recommendationIndex)) }
    pointerId.current = null; origin.current = null
    if (consumed.current) window.setTimeout(() => { consumed.current = false }, 0)
    if (!o.isOpen) o.unfreeze?.()
  }, [clearTimer])
  const onPointerCancel = useCallback(() => { clearTimer(); pointerId.current = null; origin.current = null; opts.current.close(); opts.current.unfreeze?.() }, [clearTimer])
  const onClick = useCallback((event: ReactMouseEvent<HTMLElement>) => { const o = opts.current; if (consumed.current) { event.preventDefault(); event.stopPropagation(); consumed.current = false; return }; if (o.isOpen) { o.close(); return }; o.onPrimaryClick?.() }, [])
  const onContextMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => { event.preventDefault(); event.stopPropagation(); if (!opts.current.isOpen && !consumed.current) { clearTimer(); opts.current.openAt() } }, [clearTimer])
  const onDragStart = useCallback((event: React.DragEvent<HTMLElement>) => event.preventDefault(), [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const o = opts.current
      if (!o.isOpen) {
        if ((event.key === "Enter" || event.key === " ") && o.triggerRef?.current === document.activeElement) { event.preventDefault(); o.openAt() }
        return
      }
      if (event.key === "Escape") { event.preventDefault(); o.close() }
      else if (["ArrowRight", "ArrowDown"].includes(event.key)) { event.preventDefault(); const next = (o.activeIndex + 1) % Math.max(1, o.itemCount); o.onActiveIndexChange?.(next); document.querySelector<HTMLElement>(`[data-recommendation-index="${next}"]`)?.focus() }
      else if (["ArrowLeft", "ArrowUp"].includes(event.key)) { event.preventDefault(); const next = (o.activeIndex + o.itemCount - 1) % Math.max(1, o.itemCount); o.onActiveIndexChange?.(next); document.querySelector<HTMLElement>(`[data-recommendation-index="${next}"]`)?.focus() }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); o.run(o.activeIndex) }
    }
    const prevent = (event: Event) => { const target = event.target; if (target instanceof Element && target.closest(opts.current.scope ?? ".avatar-radial-menu")) event.preventDefault() }
    document.addEventListener("keydown", key); document.addEventListener("selectstart", prevent, true); document.addEventListener("dragstart", prevent, true)
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("selectstart", prevent, true); document.removeEventListener("dragstart", prevent, true); clearTimer() }
  }, [clearTimer])
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture: () => { if (pointerId.current !== null) onPointerCancel() }, onClick, onContextMenu, onDragStart }
}
