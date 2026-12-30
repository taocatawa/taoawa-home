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
  const opened = useRef(false)
  const fromTouch = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const listening = useRef(false)
  const clearTimer = useCallback(() => { window.clearTimeout(timer.current); timer.current = undefined }, [])
  const live = useRef({ highlight: (_x: number, _y: number) => {}, finish: (_x: number, _y: number) => {} })

  const pickIndex = (x: number, y: number) => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-recommendation-index]")
    const index = Number(target?.dataset.recommendationIndex)
    return target && Number.isInteger(index) ? index : -1
  }
  const highlight = (x: number, y: number) => {
    const o = opts.current
    if (!opened.current && !o.isOpen) {
      if (origin.current && Math.hypot(x - origin.current.x, y - origin.current.y) > 14) clearTimer()
      return
    }
    const index = pickIndex(x, y)
    if (index !== o.activeIndex) o.onActiveIndexChange?.(index)
  }
  live.current.highlight = highlight

  const listeners = useRef<{
    move: (event: PointerEvent) => void
    up: (event: PointerEvent) => void
    cancel: (event: PointerEvent) => void
    touchMove: (event: TouchEvent) => void
    touchEnd: (event: TouchEvent) => void
  } | null>(null)
  if (!listeners.current) {
    listeners.current = {
      move: (event) => {
        if (pointerId.current !== event.pointerId) return
        live.current.highlight(event.clientX, event.clientY)
      },
      up: (event) => {
        if (pointerId.current === null) return
        if (fromTouch.current) {
          if (event.pointerType !== "touch") return
          live.current.finish(event.clientX, event.clientY)
          return
        }
        if (pointerId.current !== event.pointerId) return
        live.current.finish(event.clientX, event.clientY)
      },
      cancel: (event) => {
        // A touch cancel is the phone interrupting the press. Ignore it.
        // touchend / pointerup still closes the menu when the finger lifts.
        if (event.pointerType === "touch" || fromTouch.current) return
        if (pointerId.current !== event.pointerId) return
        live.current.finish(event.clientX, event.clientY)
      },
      touchMove: (event) => {
        if (pointerId.current === null || !fromTouch.current) return
        const touch = event.touches[0]
        if (!touch) return
        if (event.cancelable) event.preventDefault()
        live.current.highlight(touch.clientX, touch.clientY)
      },
      touchEnd: (event) => {
        if (event.type === "touchcancel") return
        if (pointerId.current === null || !fromTouch.current) return
        const touch = event.changedTouches[0]
        live.current.finish(touch?.clientX ?? origin.current?.x ?? 0, touch?.clientY ?? origin.current?.y ?? 0)
      },
    }
  }
  const detach = useCallback(() => {
    const ear = listeners.current
    if (!ear || !listening.current) return
    listening.current = false
    window.removeEventListener("pointermove", ear.move)
    window.removeEventListener("pointerup", ear.up)
    window.removeEventListener("pointercancel", ear.cancel)
    window.removeEventListener("touchmove", ear.touchMove)
    window.removeEventListener("touchend", ear.touchEnd)
    window.removeEventListener("touchcancel", ear.touchEnd)
  }, [])
  const finish = (x: number, y: number) => {
    if (pointerId.current === null) return
    const o = opts.current
    const moved = origin.current ? Math.hypot(x - origin.current.x, y - origin.current.y) : 0
    const wasOpen = opened.current || o.isOpen
    const touch = fromTouch.current
    clearTimer()
    pointerId.current = null
    origin.current = null
    opened.current = false
    fromTouch.current = false
    detach()
    if (wasOpen) {
      const index = pickIndex(x, y)
      if (index >= 0) o.run(index)
      else o.close()
    } else if (touch && moved < 14) {
      consumed.current = true
      o.onPrimaryClick?.()
      o.unfreeze?.()
    } else if (!o.isOpen) {
      o.unfreeze?.()
    }
    if (consumed.current) window.setTimeout(() => { consumed.current = false }, 0)
  }
  live.current.finish = finish
  const attach = () => {
    const ear = listeners.current
    if (!ear || listening.current) return
    listening.current = true
    window.addEventListener("pointermove", ear.move)
    window.addEventListener("pointerup", ear.up)
    window.addEventListener("pointercancel", ear.cancel)
    window.addEventListener("touchmove", ear.touchMove, { passive: false })
    window.addEventListener("touchend", ear.touchEnd)
    window.addEventListener("touchcancel", ear.touchEnd)
  }
  const begin = (id: number, x: number, y: number, touch: boolean) => {
    const o = opts.current
    if (pointerId.current !== null || o.isOpen) return
    fromTouch.current = touch
    opened.current = false
    pointerId.current = id
    origin.current = { x, y }
    consumed.current = false
    attach()
    const token = id
    requestAnimationFrame(() => { if (pointerId.current === token) opts.current.freeze?.() })
    clearTimer()
    timer.current = window.setTimeout(() => {
      if (pointerId.current === null) return
      const now = opts.current
      consumed.current = true
      opened.current = true
      now.onActiveIndexChange?.(-1)
      now.openAt(origin.current ?? undefined)
    }, 480)
  }

  const beginRef = useRef(begin)
  beginRef.current = begin

  useEffect(() => {
    let node: HTMLElement | null = null
    const block = (event: TouchEvent) => {
      if (event.touches.length !== 1) return
      if (event.cancelable) event.preventDefault()
      const touch = event.touches[0]
      beginRef.current(touch.identifier, touch.clientX, touch.clientY, true)
    }
    const bind = () => {
      const next = opts.current.triggerRef?.current ?? null
      if (!next || next === node) return
      if (node) node.removeEventListener("touchstart", block)
      node = next
      node.addEventListener("touchstart", block, { passive: false })
    }
    bind()
    const id = window.setInterval(bind, 300)
    return () => {
      window.clearInterval(id)
      if (node) node.removeEventListener("touchstart", block)
    }
  }, [])

  useEffect(() => () => { clearTimer(); detach() }, [clearTimer, detach])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return
    if (event.pointerType === "touch") return
    beginRef.current(event.pointerId, event.clientX, event.clientY, false)
  }, [])
  const onClick = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    const o = opts.current
    if (consumed.current) { event.preventDefault(); event.stopPropagation(); consumed.current = false; return }
    if (o.isOpen || opened.current) { o.close(); return }
    if (fromTouch.current) return
    o.onPrimaryClick?.()
  }, [])
  const onContextMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => { event.preventDefault(); event.stopPropagation() }, [])
  const onDragStart = useCallback((event: React.DragEvent<HTMLElement>) => event.preventDefault(), [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const o = opts.current
      if (!o.isOpen) {
        if ((event.key === "Enter" || event.key === " ") && o.triggerRef?.current === document.activeElement) { event.preventDefault(); o.openAt() }
        return
      }
      if (event.key === "Escape") { event.preventDefault(); o.close() }
      else if (["ArrowRight", "ArrowDown"].includes(event.key)) { event.preventDefault(); const count = Math.max(1, o.itemCount); const next = o.activeIndex < 0 ? 0 : (o.activeIndex + 1) % count; o.onActiveIndexChange?.(next); document.querySelector<HTMLElement>(`[data-recommendation-index="${next}"]`)?.focus() }
      else if (["ArrowLeft", "ArrowUp"].includes(event.key)) { event.preventDefault(); const count = Math.max(1, o.itemCount); const next = o.activeIndex < 0 ? count - 1 : (o.activeIndex - 1 + count) % count; o.onActiveIndexChange?.(next); document.querySelector<HTMLElement>(`[data-recommendation-index="${next}"]`)?.focus() }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (o.activeIndex >= 0) o.run(o.activeIndex) }
    }
    const prevent = (event: Event) => { const target = event.target; if (target instanceof Element && target.closest(opts.current.scope ?? ".avatar-radial-menu")) event.preventDefault() }
    document.addEventListener("keydown", key); document.addEventListener("selectstart", prevent, true); document.addEventListener("dragstart", prevent, true)
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("selectstart", prevent, true); document.removeEventListener("dragstart", prevent, true); clearTimer() }
  }, [clearTimer])
  return {
    onPointerDown,
    onPointerMove: () => {},
    onPointerUp: () => {},
    onPointerCancel: () => {},
    onLostPointerCapture: () => {},
    onClick,
    onContextMenu,
    onDragStart,
  }
}
