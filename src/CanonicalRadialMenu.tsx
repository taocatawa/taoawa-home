import React, { useLayoutEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import "./canonical-radial-menu.css"

export type CanonicalRadialAction = {
  id: string
  label: string
  run: () => void
  icon?: ReactNode
}
export type CanonicalRadialMenuProps = {
  actions: CanonicalRadialAction[]
  center: { x: number; y: number }
  activeIndex?: number
  onActiveIndexChange?: (index: number) => void
  onClose: () => void
  leaving?: boolean
  menuLabel?: string
  /** Optional selector attribute for integrations that already track active item by index. */
  itemIndexAttribute?: "data-avatar-quick-index" | "data-recommendation-index"
}

/**
 * Controlled, framework-agnostic menu surface. Consumers own open/close state:
 * conditionally render this component from a React root, and call their own
 * open handler from any existing DOM button (for example via a React state
 * setter exposed on window or a small custom event bridge). Every action is
 * `{ id, label, run, icon? }`; `icon` accepts any ReactNode.
 */

export function radialMenuPosition(center: { x: number; y: number }, index: number, count: number) {
  const vv = window.visualViewport
  const left = vv?.offsetLeft ?? 0
  const top = vv?.offsetTop ?? 0
  const width = vv?.width || window.innerWidth
  const height = vv?.height || window.innerHeight
  const inward = Math.atan2(top + height / 2 - center.y, left + width / 2 - center.x) * 180 / Math.PI
  const angle = inward + (index - (count - 1) / 2) * Math.min(38, 152 / Math.max(1, count - 1))
  const radians = angle * Math.PI / 180
  const radius = width <= 520 ? 112 : 128
  const margin = 36
  return {
    x: Math.max(left + margin, Math.min(left + width - margin, center.x + Math.cos(radians) * radius)),
    y: Math.max(top + margin, Math.min(top + height - margin, center.y + Math.sin(radians) * radius)),
  }
}

function DefaultIcon({ id }: { id: string }) {
  const common = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const }
  if (id === "search" || id === "__search") return <svg {...common}><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.5 4.5" /></svg>
  if (id === "ai-search" || id === "__ai-search") return <svg {...common}><path d="m12 2.8 2.65 6.55L21.2 12l-6.55 2.65L12 21.2l-2.65-6.55L2.8 12l6.55-2.65L12 2.8Z" /><path d="M19 3v4M17 5h4" /></svg>
  if (id === "top" || id === "__top") return <svg {...common}><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
  if (id === "section") return <svg {...common}><path d="M4 5h16M4 12h12M4 19h8" /><path d="m17 16 3 3 3-3" /></svg>
  if (id === "add" || id === "upload") return <svg {...common}><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M5 14v5h14v-5" /></svg>
  return <svg {...common}><circle cx="12" cy="12" r="8.4" /><path d="m14.6 9.4-2 5.2-5.2 2 2-5.2 5.2-2Z" /></svg>
}

export function CanonicalRadialMenu({ actions, center, activeIndex = 0, onActiveIndexChange, onClose, leaving = false, menuLabel = "页面快捷操作", itemIndexAttribute = "data-recommendation-index" }: CanonicalRadialMenuProps) {
  const [below, setBelow] = useState(false)
  useLayoutEffect(() => {
    const vv = window.visualViewport
    const top = vv?.offsetTop ?? 0
    const height = vv && vv.height > 0 ? vv.height : document.documentElement.clientHeight || window.innerHeight
    const above = Math.max(0, center.y - top - 12)
    const belowSpace = Math.max(0, top + height - center.y - 12)
    setBelow(belowSpace > above)
  }, [center.x, center.y, actions.length])
  if (typeof document === "undefined") return null
  return createPortal(<>
    <div className={`avatar-radial-backdrop${leaving ? " is-leaving" : ""}`} aria-hidden="true" />
    <div className={`avatar-radial-anchor${leaving ? " is-leaving" : ""}`} aria-hidden="true" style={{ left: center.x, top: center.y, zIndex: 101 }} />
    <div className={`avatar-radial-menu${below ? " menu-below" : ""}${leaving ? " is-leaving" : ""}`} role="menu" aria-label={menuLabel}>
      {actions.map((action, index) => {
        const point = radialMenuPosition(center, index, actions.length)
        const selected = activeIndex === index
        const ai = action.id === "ai-search" || action.id === "__ai-search"
        return <button key={`${action.id}-${index}`} type="button" role="menuitem" className={`avatar-radial-item${ai ? ` ai-search-entry${point.x < 140 ? " ai-label-right" : ""}` : ""}${selected ? " active" : ""}`} data-recommendation-index={index} data-avatar-quick-index={index} {...{ [itemIndexAttribute]: index }} aria-label={action.label} aria-current={selected ? "true" : undefined} data-active={selected ? "true" : undefined} style={{ left: point.x, top: point.y, ["--from-x" as string]: `${center.x - point.x}px`, ["--from-y" as string]: `${center.y - point.y}px`, ["--pop-delay" as string]: leaving ? "0ms" : `${Math.min(index * 22, 88)}ms` }} onPointerEnter={() => onActiveIndexChange?.(index)} onContextMenu={event => event.preventDefault()} onDragStart={event => event.preventDefault()} onClick={event => { event.stopPropagation(); action.run() }}>
          <span className="avatar-radial-bubble">{action.icon ?? <DefaultIcon id={action.id} />}</span><span className="avatar-radial-tip" aria-hidden="true">{action.label}</span>
        </button>
      })}
    </div>
  </>, document.body)
}

export default CanonicalRadialMenu
