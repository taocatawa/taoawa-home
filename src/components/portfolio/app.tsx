import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import NumberFlow from "@number-flow/react"
import { BotAvatar, type BotAvatarElement } from "@bot-avatar/react"
import { createPortal, flushSync } from "react-dom"
import { PageViewCounter } from "@/components/page-view-counter"
import { ArrowLeft, BookOpen, Briefcase, Compass, FolderOpen, Heart, Mail, Menu, Moon, Sparkles, Sun, UserRound } from "lucide-react"
import {
  GlassMenuItem as LgMenuItem,
  GlassMenuPopup,
  GlassMenuSeparator,
  GlassMenuSubmenu,
  GlassMenuSubmenuPopup,
  GlassMenuSubmenuTrigger,
  GlassMenu as LgMenu,
  GlassMenuTrigger as LgMenuTrigger,
  GlassProvider,
  GlassButton as LgButton,
  GlassSegmented,
  GlassSegmentedItem,
  GlassSurface,
  GlassTab,
  GlassTabBar,
  GlassToolbar,
  GlassToolbarButton,
  GlassToolbarSpacer,
} from "@glass-hq/liquid-glass/react"
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover"
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button"
import {
  GlassAccordion,
  createAccordionController,
  GlassAccordionClose,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionList,
  GlassAccordionNext,
  GlassAccordionPrevious,
  GlassAccordionTrigger,
} from "@/components/liquid-glass/glass-accordion"
import { GlassButton } from "@/components/liquid-glass/glass-button"
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassButtonGroupText,
} from "@/components/liquid-glass/glass-button-group"
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogIcon,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog"
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuTrigger,
} from "@/components/liquid-glass/glass-dropdown-menu"
import { GlassInput } from "@/components/liquid-glass/glass-input"
import { GlassSearch, type GlassSearchItem, type GlassSearchLayer } from "@/components/liquid-glass/glass-search"
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverDescription,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover"
import { GlassPopupAnchor, GlassPopupSurface, GlassPopupText, useGlassPopup } from "@/components/liquid-glass/glass-popup"
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm"
import { GlassLayer, GlassReveal, GlassStyles, GlassSwap, BUTTON_OPTICS } from "@/components/liquid-glass/glass-layer"
import { GlassCard } from "@/components/liquid-glass/glass-card"
import { GlassTabs } from "@/components/liquid-glass/glass-tabs"
import { toast } from "@/components/liquid-glass/glass-toast"
import { GlassToaster } from "@/components/liquid-glass/glass-toast"
import { giveHearts, readHearts } from "@/lib/hearts"
import { askPageSearch, getVisiblePageContext } from "@/lib/avatar-page-search"
import { getGlassEngine, setGlassTempo, type GlassTempo } from "@/components/liquid-glass/engine"
import { pullPage, sweepPage, warmSweep } from "@/components/liquid-glass/glass-sweep"
import { Icon } from "@/components/liquid-glass/controls/Icon"
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider"
import {
  experience,
  personal,
  projects,
  sections,
  skills,
  social,
  thoughts,
  type Project,
  type ProjectKind,
  type SectionId,
  type Thought,
} from "@/lib/portfolio"
import { useTheme } from "@/components/theme"
import FloatingNadeshiko from "@/FloatingNadeshiko"
import { CanonicalRadialMenu } from "@/CanonicalRadialMenu"

const KIND_LABEL = {
  product: "产品",
  research: "研究",
  interface: "界面",
} as const

const KINDS = [
  { value: "all", label: "全部" },
  { value: "product", label: "产品" },
  { value: "research", label: "研究" },
  { value: "interface", label: "界面" },
] as const

type KindFilter = (typeof KINDS)[number]["value"]

const SECTION_ICON: Record<SectionId, ReactNode> = {
  intro: <UserRound size={16} />,
  work: <Briefcase size={16} />,
  projects: <FolderOpen size={16} />,
  thoughts: <BookOpen size={16} />,
  connect: <Mail size={16} />,
  tip: <Heart size={16} />,
}

const layers: GlassSearchLayer[] = [
  { value: "sections", label: "章节", icon: <Compass />, items: sections.map((section) => ({ value: section.id, label: section.label })) },
  {
    value: "work",
    label: "经历",
    icon: <Briefcase />,
    items: experience.map((job) => ({ value: `${job.year}-${job.role}`, label: job.role, description: `${job.company} · ${job.year}`, keywords: job.technologies })),
  },
  {
    value: "projects",
    label: "项目",
    icon: <Sparkles />,
    items: projects.map((project) => ({ value: project.title, label: project.title, description: project.year, keywords: [project.kind, project.summary, ...project.stack] })),
  },
  {
    value: "notes",
    label: "笔记",
    icon: <FolderOpen />,
    items: thoughts.map((post) => ({ value: post.title, label: post.title, description: post.date, keywords: [post.excerpt] })),
  },
  { value: "skills", label: "技能", icon: <Sparkles />, items: skills.map((name) => ({ value: name, label: name })) },
]

const SORTS = [
  { value: "newest", label: "最新" },
  { value: "oldest", label: "最早" },
  { value: "name", label: "名称" },
] as const

type SortId = (typeof SORTS)[number]["value"]

type Reading = {
  title: string
  meta: string
  body: string[]
}

let sectionNavigationSequence = 0
let cancelPendingSectionHash: (() => void) | null = null

function updateSectionHashAfterScroll(id: string, target: HTMLElement, sequence: number) {
  cancelPendingSectionHash?.()
  let timer: number | undefined
  const cleanup = () => {
    if (timer !== undefined) window.clearTimeout(timer)
    window.removeEventListener("scroll", onScroll)
    if (cancelPendingSectionHash === cleanup) cancelPendingSectionHash = null
  }
  const finish = () => {
    cleanup()
    if (sequence !== sectionNavigationSequence) return
    const marginTop = Number.parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0
    const intendedTop = window.scrollY + target.getBoundingClientRect().top - marginTop
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const expectedTop = Math.min(maxScroll, Math.max(0, intendedTop))
    if (Math.abs(window.scrollY - expectedTop) <= 4) history.replaceState(null, "", `#${id}`)
  }
  const onScroll = () => {
    if (timer !== undefined) window.clearTimeout(timer)
    timer = window.setTimeout(finish, 180)
  }
  cancelPendingSectionHash = cleanup
  window.addEventListener("scroll", onScroll, { passive: true })
  onScroll()
}

function go(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  const sequence = ++sectionNavigationSequence
  cancelPendingSectionHash?.()
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
  if (reduce) history.replaceState(null, "", `#${id}`)
  else updateSectionHashAfterScroll(id, target, sequence)
}

function useActiveSection() {
  const [active, setActive] = useState<SectionId>("intro")
  useEffect(() => {
    let frame = 0
    const pick = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const mark = 140
        let current: SectionId = sections[0].id
        for (const section of sections) {
          const node = document.getElementById(section.id)
          if (!node) continue
          if (node.getBoundingClientRect().top <= mark) current = section.id
        }
        setActive((prev) => (prev === current ? prev : current))
      })
    }
    pick()
    window.addEventListener("scroll", pick, { passive: true })
    window.addEventListener("hashchange", pick)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", pick)
      window.removeEventListener("hashchange", pick)
    }
  }, [])
  return active
}

function Mark({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block text-[12px] leading-none font-semibold tracking-tight text-[#0071e3] dark:text-[#2997ff]">
      {children}
    </span>
  )
}

function AnimatedNumber({ value }: { value: number }) {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  return hydrated
    ? <NumberFlow value={value} locales="zh-CN" format={{ useGrouping: false }} />
    : <span>{value}</span>
}

function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <GlassCard tint={0.94} blur={2} className={`glass-panel relative ${className ?? ""}`}>
      {children}
    </GlassCard>
  )
}

function Backdrop() {
  return (
    <div aria-hidden data-glass-skip="" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <img src="/dunes.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="stage absolute inset-0" />
    </div>
  )
}

function FloatingTaoAvatar() {
  const avatar = useRef<BotAvatarElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const avatarAction = useRef("")
  const resetIdle = useRef<() => void>(() => {})
  const [clientReady, setClientReady] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null)
  const [quickActions, setQuickActions] = useState<{ label: string; target: string }[] | null>(null)
  const [menuCenter, setMenuCenter] = useState<{ x: number; y: number } | null>(null)
  const [activeQuickActionIndex, setActiveQuickActionIndex] = useState(0)
  const [aiSearchOpen, setAiSearchOpen] = useState(false)
  const [aiQuestion, setAiQuestion] = useState("")
  const [aiAnswer, setAiAnswer] = useState("")
  const [aiError, setAiError] = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const holdTimer = useRef<number | null>(null)
  const holdOrigin = useRef<{ x: number; y: number } | null>(null)
  const openedByHold = useRef(false)
  const suppressAvatarClick = useRef(false)
  const activeQuickAction = useRef(0)
  const recommendationCache = useRef(new Map<string, string[]>())
  const recommendationInFlight = useRef(new Set<string>())
  const recommendationRetryAfter = useRef(new Map<string, number>())
  useEffect(() => setClientReady(true), [])
  useEffect(() => {
    const preventNativeBotMenu = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || !target.closest("[data-home-bot-touch-target]")) return
      event.preventDefault()
    }
    document.addEventListener("contextmenu", preventNativeBotMenu, true)
    document.addEventListener("selectstart", preventNativeBotMenu, true)
    document.addEventListener("dragstart", preventNativeBotMenu, true)
    return () => {
      document.removeEventListener("contextmenu", preventNativeBotMenu, true)
      document.removeEventListener("selectstart", preventNativeBotMenu, true)
      document.removeEventListener("dragstart", preventNativeBotMenu, true)
    }
  }, [])
  useEffect(() => { if (!aiSearchOpen) return; const sync = () => { const vv = window.visualViewport; document.documentElement.style.setProperty("--avatar-search-vv-top", `${vv?.offsetTop ?? 0}px`); document.documentElement.style.setProperty("--avatar-search-vv-height", `${vv?.height && vv.height > 0 ? vv.height : document.documentElement.clientHeight || window.innerHeight}px`) }; sync(); window.visualViewport?.addEventListener("resize", sync); window.visualViewport?.addEventListener("scroll", sync); window.addEventListener("resize", sync); return () => { window.visualViewport?.removeEventListener("resize", sync); window.visualViewport?.removeEventListener("scroll", sync); window.removeEventListener("resize", sync) } }, [aiSearchOpen])

  const getQuickActionContext = () => {
    const seen = new Set<string>()
    const visibleSections = sections.flatMap((section) => {
      const node = document.getElementById(section.id)
      if (!node) return []
      const rect = node.getBoundingClientRect()
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return []
      seen.add(section.id)
      return [{ label: `当前：${section.label}`, target: section.id }]
    })
    const upcoming = sections.filter((section) => !seen.has(section.id)).slice(0, 2).map((section) => ({ label: `前往${section.label}`, target: section.id }))
    const actions: { label: string; target: string }[] = [...visibleSections.slice(0, 2), ...upcoming]
    // Include this safe local action in both the prefetch and menu contexts;
    // the target is resolved only when selected, so hydration timing cannot
    // change the candidate IDs between recommendation and display.
    actions.push({ label: "打开搜索", target: "__search" })
    actions.push({ label: "AI 搜索本页", target: "__ai-search" })
    actions.push({ label: "返回顶部", target: "__top" })
    const active = [...sections].reverse().find((section) => {
      const node = document.getElementById(section.id)
      return node && node.getBoundingClientRect().top <= 140
    })
    const section = active?.id ?? sections[0]?.id ?? "intro"
    const signature = `${section}|${actions.map((action) => action.target).join(",")}`
    return { actions: actions.slice(0, 6), section, signature }
  }
  const prefetchQuickActionRecommendation = async () => {
    const { actions, section, signature } = getQuickActionContext()
    if (recommendationCache.current.has(signature) || recommendationInFlight.current.has(signature)) return
    if ((recommendationRetryAfter.current.get(signature) ?? 0) > Date.now()) return
    recommendationInFlight.current.add(signature)
    const candidates = actions.map(({ label, target }) => ({
      id: target.slice(0, 40),
      label: label.replace(/[\u0000-\u001f]/g, "").slice(0, 48),
    }))
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 7000)
    try {
      const response = await fetch("/_avatar/recommend", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "桃绿 — 个人主页", section: sections.some((item) => item.id === section) ? section : sections[0]?.id ?? "intro", candidates }),
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      })
      if (!response.ok) throw new Error(`Recommendation HTTP ${response.status}`)
      const result: unknown = await response.json()
      if (!result || typeof result !== "object" || (result as { source?: unknown }).source !== "ai" || !Array.isArray((result as { order?: unknown }).order)) throw new Error("Invalid recommendation response")
      const candidateIds = new Set(candidates.map((candidate) => candidate.id))
      const order = (result as { order: unknown[] }).order
      if (order.length !== candidates.length || order.some((id) => typeof id !== "string" || !candidateIds.has(id)) || new Set(order).size !== order.length) throw new Error("Incomplete recommendation order")
      recommendationCache.current.set(signature, order as string[])
      recommendationRetryAfter.current.delete(signature)
    } catch {
      // The synchronous local menu remains available when recommendation is unavailable.
      recommendationRetryAfter.current.set(signature, Date.now() + 30_000)
    } finally {
      window.clearTimeout(timeout)
      recommendationInFlight.current.delete(signature)
    }
  }
  const openQuickActions = (origin?: { x: number; y: number }) => {
    const { actions, signature } = getQuickActionContext()
    const order = recommendationCache.current.get(signature)
    const byTarget = new Map(actions.map((action) => [action.target, action]))
    const orderedActions = order ? order.flatMap((id) => byTarget.has(id) ? [byTarget.get(id)!] : []) : actions
    const rect = container.current?.querySelector<HTMLElement>("[data-home-bot-touch-target]")?.getBoundingClientRect()
    setMenuCenter(origin ?? (rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: window.innerWidth - 48, y: window.innerHeight - 48 }))
    activeQuickAction.current = 0
    setActiveQuickActionIndex(0)
    setQuickActions(orderedActions.slice(0, 6))
  }

  useEffect(() => {
    if (!clientReady) return
    let timer = 0
    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { void prefetchQuickActionRecommendation() }, 1400)
    }
    schedule()
    window.addEventListener("scroll", schedule, { passive: true })
    return () => { window.clearTimeout(timer); window.removeEventListener("scroll", schedule) }
  }, [clientReady])
  const runQuickAction = (target: string) => {
    setQuickActions(null)
    openedByHold.current = false
    suppressAvatarClick.current = false
    if (target === "__top") {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
      return
    }
    if (target === "__search") {
      const search = document.querySelector<HTMLInputElement>("[data-glass-host] input[aria-label='搜索作品集']")
      if (search) { search.focus(); search.click() }
      return
    }
    if (target === "__ai-search") {
      setAiQuestion(""); setAiAnswer(""); setAiError(""); setAiSearchOpen(true)
      return
    }
    const node = document.getElementById(target)
    if (node) go(target)
  }
  const cancelHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
    holdOrigin.current = null
  }

  useEffect(() => {
    const root = container.current
    if (!clientReady || !root) return
    let frame = 0
    const safe = document.createElement("div")
    safe.setAttribute("aria-hidden", "true")
    safe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"
    document.body.appendChild(safe)
    const dialogSelector = "[role='dialog'], dialog[open], [aria-modal='true'], [data-state='open'][data-radix-popper-content-wrapper], [data-glass-popup], [data-glass-dialog]"
    const controlSelector = "a[href], button, input, textarea, select, summary, label, [role='button'], [role='link'], [role='textbox'], [role='searchbox'], [role='combobox'], [role='slider'], [role='switch'], [role='checkbox'], [role='radio'], [role='menuitem'], [role='option'], [role='tab'], [role='treeitem'], [role='gridcell'], [tabindex]:not([tabindex='-1']), [contenteditable='true']"
    const candidateSelector = `${dialogSelector}, ${controlSelector}`
    const tracked = new Set<HTMLElement>()
    const visible = new Set<HTMLElement>()
    const pendingVisibility = new Set<HTMLElement>()
    let visibility: IntersectionObserver | null = null
    const refreshTracked = () => {
      const next = new Set(Array.from(document.querySelectorAll<HTMLElement>(candidateSelector)).filter((node) => !root.contains(node)))
      for (const node of tracked) {
        if (next.has(node)) continue
        visibility?.unobserve(node)
        tracked.delete(node)
        visible.delete(node)
        pendingVisibility.delete(node)
      }
      for (const node of next) {
        if (tracked.has(node)) continue
        tracked.add(node)
        pendingVisibility.add(node)
        visibility?.observe(node)
      }
    }
    const schedule = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const safeStyle = getComputedStyle(safe)
        const inset = { top: parseFloat(safeStyle.paddingTop) || 0, right: parseFloat(safeStyle.paddingRight) || 0, bottom: parseFloat(safeStyle.paddingBottom) || 0, left: parseFloat(safeStyle.paddingLeft) || 0 }
        const width = root.offsetWidth
        const height = root.offsetHeight
        if (!width || !height) return
        const vw = document.documentElement.clientWidth
        const vh = document.documentElement.clientHeight
        const pad = 12
        const x0 = Math.max(inset.left + pad, 0)
        const y0 = Math.max(inset.top + pad, 0)
        const x1 = vw - inset.right - pad - width
        const y1 = vh - inset.bottom - pad - height
        if (x1 < x0 || y1 < y0) {
          setPlacement((old) => old === null ? old : null)
          return
        }
        const candidates: { left: number; top: number }[] = [{ left: x1, top: y1 }]
        const obstacles: DOMRect[] = []
        const addObstacle = (rect: DOMRect) => {
          if (rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < vw && rect.top < vh) obstacles.push(rect)
        }
        const checked = new Set([...visible, ...pendingVisibility])
        const dialogs = Array.from(checked).filter((node) => node.matches(dialogSelector))
        for (const node of dialogs) {
          if (root.contains(node) || node.closest("[aria-hidden='true'], [inert]")) continue
          const css = getComputedStyle(node)
          if (css.display !== "none" && css.visibility !== "hidden" && Number(css.opacity) > 0) addObstacle(node.getBoundingClientRect())
        }
        for (const node of checked) {
          if (!node.matches(controlSelector) || dialogs.some((dialog) => dialog.contains(node))) continue
          if (root.contains(node) || node.closest("[aria-hidden='true'], [inert]")) continue
          const rect = node.getBoundingClientRect()
          const css = getComputedStyle(node)
          if (rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < vw && rect.top < vh && css.display !== "none" && css.visibility !== "hidden" && Number(css.opacity) > 0) addObstacle(rect)
        }
        for (const rect of obstacles) {
          const left = rect.left - width - pad
          const right = rect.right + pad
          const above = rect.top - height - pad
          const below = rect.bottom + pad
          for (const point of [{ left, top: y1 }, { left: x1, top: above }, { left: right, top: y1 }, { left: x1, top: below }, { left, top: above }, { left: right, top: above }, { left, top: below }, { left: right, top: below }]) {
            const bounded = { left: Math.min(x1, Math.max(x0, point.left)), top: Math.min(y1, Math.max(y0, point.top)) }
            if (!candidates.some((candidate) => candidate.left === bounded.left && candidate.top === bounded.top)) candidates.push(bounded)
          }
        }
        candidates.push({ left: x0, top: y1 }, { left: x1, top: y0 }, { left: x0, top: y0 })
        const clear = (point: { left: number; top: number }) => !obstacles.some((rect) =>
          point.left < rect.right && point.left + width > rect.left && point.top < rect.bottom && point.top + height > rect.top,
        )
        // Select the nearest clear point in one pass instead of sorting all
        // generated candidates on every scroll frame.
        let chosen: { left: number; top: number } | undefined
        let bestDistance = Number.POSITIVE_INFINITY
        for (const candidate of candidates) {
          if (!clear(candidate)) continue
          const dx = x1 - candidate.left
          const dy = y1 - candidate.top
          const distance = dx * dx + dy * dy
          if (distance < bestDistance) {
            bestDistance = distance
            chosen = candidate
          }
        }
        if (!chosen) {
          setPlacement((old) => old === null ? old : null)
          return
        }
        const hits = document.elementsFromPoint(chosen.left + width / 2, chosen.top + height / 2)
        const underlying = hits.find((hit) => hit !== root && !root.contains(hit))
        const overText = !!underlying?.closest("p, h1, h2, h3, h4, li, blockquote, [data-readable-content]")
        const opacity = overText ? "0.58" : "1"
        if (root.style.getPropertyValue("--avatar-obstruction-opacity") !== opacity) {
          root.style.setProperty("--avatar-obstruction-opacity", opacity)
        }
        setPlacement((old) => old?.left === chosen.left && old.top === chosen.top ? old : chosen)
      })
    }
    visibility = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const node = entry.target as HTMLElement
        pendingVisibility.delete(node)
        if (entry.isIntersecting) visible.add(node)
        else visible.delete(node)
      }
      schedule()
    })
    refreshTracked()
    const observer = new MutationObserver((records) => {
      const shouldRefresh = records.some((record) => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement
        if (!target || root.contains(target) || safe.contains(target)) return false
        if (record.type === "attributes") {
          const attribute = record.attributeName ?? ""
          if (attribute === "class" || attribute === "style") return target.matches(candidateSelector) || target.matches(dialogSelector)
          if (attribute === "aria-hidden" || attribute === "inert") return true
          return ["role", "tabindex", "href", "contenteditable", "aria-modal", "data-state", "hidden", "open"].includes(attribute)
        }
        if (record.type !== "childList") return false
        return [...record.addedNodes, ...record.removedNodes].some((node) => node instanceof Element && (node.matches(candidateSelector) || node.querySelector(candidateSelector) !== null))
      })
      if (shouldRefresh) refreshTracked()
      if (shouldRefresh) schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden", "aria-modal", "open", "inert", "role", "tabindex", "href", "contenteditable", "data-state"] })
    const resize = new ResizeObserver(schedule)
    resize.observe(root)
    resize.observe(document.body)
    resize.observe(document.documentElement)
    document.addEventListener("scroll", schedule, { passive: true, capture: true })
    window.addEventListener("resize", schedule, { passive: true })
    schedule()
    return () => {
      observer.disconnect()
      safe.remove()
      resize.disconnect()
      visibility?.disconnect()
      document.removeEventListener("scroll", schedule, true)
      window.removeEventListener("resize", schedule)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [clientReady])

  useEffect(() => {
    const element = avatar.current
    if (!clientReady || !element) return

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let idleTimer = 0
    const actions = ["happy", "nod", "shake", "blink2", "angry"] as const
    const idleActions = ["nod", "shake", "blink2", "happy", "angry"] as const
    const playDifferent = (pool: readonly string[]) => {
      const choices = pool.filter((action) => action !== avatarAction.current)
      const action = choices[Math.floor(Math.random() * choices.length)] ?? pool[0]
      avatarAction.current = action
      element.play(action)
    }
    const scheduleIdleAction = () => {
      window.clearTimeout(idleTimer)
      if (reducedMotion.matches) return
      // Keep the character lively without competing with the user's reading.
      const delay = 30000 + Math.random() * 15000
      idleTimer = window.setTimeout(() => {
        if (!document.hidden && Date.now() - lastInteraction > delay - 500) {
          playDifferent(idleActions)
        }
        scheduleIdleAction()
      }, delay)
    }
    let lastInteraction = Date.now()
    const markInteraction = () => {
      lastInteraction = Date.now()
      scheduleIdleAction()
    }
    resetIdle.current = markInteraction
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (!target || target.closest("[data-floating-avatar]")) return
      markInteraction()
      playDifferent(actions)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== "Enter" && event.key !== "Escape")) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest("[data-floating-avatar], button, a")) return
      markInteraction()
      playDifferent(event.key === "Enter" ? ["nod", "happy", "blink2"] : ["shake", "angry", "blink2"])
    }
    const onMotionPreferenceChange = () => {
      if (reducedMotion.matches) window.clearTimeout(idleTimer)
      else scheduleIdleAction()
    }
    scheduleIdleAction()
    reducedMotion.addEventListener("change", onMotionPreferenceChange)
    document.addEventListener("click", onClick)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      window.clearTimeout(idleTimer)
      resetIdle.current = () => {}
      reducedMotion.removeEventListener("change", onMotionPreferenceChange)
      document.removeEventListener("click", onClick)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [clientReady])

  useEffect(() => {
    if (!quickActions) return
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && (container.current?.contains(target) || (target instanceof Element && target.closest(".avatar-radial-menu")))) return
      setQuickActions(null)
      openedByHold.current = false
      suppressAvatarClick.current = false
    }
    document.addEventListener("pointerdown", dismissOutside, true)
    return () => document.removeEventListener("pointerdown", dismissOutside, true)
  }, [quickActions])

  return (
    <div ref={container} data-floating-avatar="" className="pointer-events-none fixed z-50 transition-[left,top,opacity] duration-100 motion-reduce:transition-none" style={{ left: placement?.left ?? "auto", top: placement?.top ?? "auto", right: placement ? "auto" : "0.75rem", bottom: placement ? "auto" : "calc(env(safe-area-inset-bottom) + 1rem)", visibility: placement ? "visible" : "hidden", opacity: quickActions ? 1 : "var(--avatar-obstruction-opacity, 1)", zIndex: quickActions ? 110 : 50 }} onPointerMove={(event) => {
      if (holdOrigin.current && holdTimer.current !== null && Math.hypot(event.clientX - holdOrigin.current.x, event.clientY - holdOrigin.current.y) > 12) cancelHold()
      if (quickActions) {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-avatar-quick-index]")
        if (target) {
          const index = Number(target.dataset.avatarQuickIndex)
          if (activeQuickAction.current !== index) {
            activeQuickAction.current = index
            setActiveQuickActionIndex(index)
          }
        }
      }
    }} onPointerUp={(event) => {
      cancelHold()
      if (openedByHold.current && quickActions) {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-avatar-quick-index]")
        if (target) {
          const index = Number(target.dataset.avatarQuickIndex)
          openedByHold.current = false
          suppressAvatarClick.current = true
          window.setTimeout(() => { suppressAvatarClick.current = false }, 0)
          runQuickAction(quickActions[index]?.target ?? "__top")
        } else {
          window.setTimeout(() => { openedByHold.current = false; suppressAvatarClick.current = false }, 0)
        }
      }
    }} onPointerCancel={() => { cancelHold(); openedByHold.current = false; suppressAvatarClick.current = false; setQuickActions(null) }} onKeyDown={(event) => {
      if (event.key === "Escape") { setQuickActions(null); cancelHold(); openedByHold.current = false }
      if (quickActions && ["ArrowDown", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault()
        activeQuickAction.current = event.key === "Home" ? 0 : event.key === "End" ? quickActions.length - 1 : (activeQuickAction.current + 1) % quickActions.length
        setActiveQuickActionIndex(activeQuickAction.current)
        document.querySelectorAll<HTMLElement>("[data-avatar-quick-index]")[activeQuickAction.current]?.focus()
      }
      if (quickActions && ["ArrowUp", "ArrowLeft"].includes(event.key)) {
        event.preventDefault()
        activeQuickAction.current = (activeQuickAction.current + quickActions.length - 1) % quickActions.length
        setActiveQuickActionIndex(activeQuickAction.current)
        document.querySelectorAll<HTMLElement>("[data-avatar-quick-index]")[activeQuickAction.current]?.focus()
      }
    }}>
      <button data-home-bot-touch-target type="button" className="pointer-events-auto relative block size-24 touch-none select-none cursor-pointer overflow-hidden rounded-3xl border border-black/10 bg-white/85 p-1.5 shadow-lg backdrop-blur-sm transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white/15 dark:bg-neutral-900/85 sm:size-28" style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }} aria-label="和动态头像互动；长按打开扇形快捷菜单" aria-haspopup="menu" aria-expanded={!!quickActions} title="点我互动" onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        holdOrigin.current = { x: event.clientX, y: event.clientY }
        holdTimer.current = window.setTimeout(() => { openedByHold.current = true; suppressAvatarClick.current = true; openQuickActions(holdOrigin.current ?? undefined) }, 520)
      }} onClick={(event) => {
        if (suppressAvatarClick.current || openedByHold.current) { event.preventDefault(); suppressAvatarClick.current = false; openedByHold.current = false; return }
        if (quickActions) { setQuickActions(null); openedByHold.current = false; suppressAvatarClick.current = false; return }
        resetIdle.current(); const choices = ["happy", "nod", "shake", "blink2", "angry"].filter((action) => action !== avatarAction.current); const action = choices[Math.floor(Math.random() * choices.length)] ?? "happy"; avatarAction.current = action; avatar.current?.play(action)
      }} onContextMenu={(event) => { event.preventDefault(); if (quickActions) return; const origin = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : holdOrigin.current ?? undefined; openQuickActions(origin) }} onKeyDown={(event) => { if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) { event.preventDefault(); openedByHold.current = false; openQuickActions() } }}>
        <img className={`absolute inset-1.5 size-[calc(100%-0.75rem)] object-contain ${loaded ? "invisible" : ""}`} src="/avatar/nadeshiko-flat.webp" alt="" width={112} height={112} draggable={false} />
        {clientReady && <BotAvatar ref={avatar} pack="/avatar/nadeshiko.json" track="page" fallback="/avatar/nadeshiko-flat.webp" aria-hidden="true" onLoad={() => setLoaded(true)} style={{ display: "block", width: "100%", height: "100%" }} />}
      </button>
      {!quickActions && <span aria-hidden className="pointer-events-none absolute -top-1 right-0 size-2 animate-pulse rounded-full bg-[#0071e3]/70 motion-reduce:animate-none" />}
      {quickActions && menuCenter && <CanonicalRadialMenu
        actions={quickActions.map((action) => ({ id: action.target, label: action.label, run: () => runQuickAction(action.target) }))}
        center={menuCenter}
        activeIndex={activeQuickActionIndex}
        onActiveIndexChange={(index) => { activeQuickAction.current = index; setActiveQuickActionIndex(index) }}
        onClose={() => { setQuickActions(null); openedByHold.current = false; suppressAvatarClick.current = false }}
        menuLabel="页面快捷操作"
        itemIndexAttribute="data-avatar-quick-index"
      />}
      <GlassDialog open={aiSearchOpen} onOpenChange={setAiSearchOpen}>
        <GlassDialogContent className="avatar-ai-search-content w-[min(28rem,calc(100vw-2rem))]">
          <GlassDialogTitle className="avatar-ai-search-title">利用DeepSeek搜索</GlassDialogTitle>
          <form className="grid gap-3" onSubmit={async (event) => {
            event.preventDefault()
            const question = aiQuestion.trim()
            if (!question || aiLoading) return
            setAiLoading(true); setAiError(""); setAiAnswer("")
            try { setAiAnswer(await askPageSearch(question, (document.title || "当前页面").slice(0, 160), getVisiblePageContext())) }
            catch (error) { setAiError(error instanceof Error ? error.message : "搜索失败，请稍后重试") }
            finally { setAiLoading(false) }
          }}>
            <label className="sr-only" htmlFor="avatar-page-ai-question">你的问题</label>
            <GlassInput className="avatar-ai-search-input" id="avatar-page-ai-question" value={aiQuestion} maxLength={400} onChange={(event) => setAiQuestion(event.target.value)} placeholder="搜索框" aria-label="你的问题" />

            {aiError && <p role="alert" className="avatar-ai-search-error text-sm text-red-600 dark:text-red-400">{aiError}</p>}
            {aiAnswer && <div aria-live="polite" className="avatar-ai-search-answer max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-black/10 bg-black/5 p-3 text-sm leading-relaxed dark:border-white/10 dark:bg-white/5">{aiAnswer}</div>}
            <GlassDialogFooter className="avatar-ai-search-footer">
              <GlassDialogClose>关闭</GlassDialogClose>
              <button type="submit" disabled={!aiQuestion.trim() || aiLoading} className="avatar-ai-search-submit rounded-full bg-[#0088ff] px-5 py-2.5 text-sm font-medium text-white transition hover:brightness-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]">{aiLoading ? "搜索中…" : "发送"}</button>
            </GlassDialogFooter>
          </form>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  )
}
function Bio() {
  const parts = personal.bio.split(/(设计|技术|体验)/)
  return (
    <p className="max-w-md text-lg leading-relaxed text-muted sm:text-xl dark:text-muted-dark">
      {parts.map((part, index) => (
        <span
          key={`${part}-${index}`}
          className={part === "设计" || part === "技术" || part === "体验" ? "text-ink dark:text-ink-dark" : undefined}
        >
          {part}
        </span>
      ))}
    </p>
  )
}

function useGlassSettled() {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      setSettled(true)
    }
    if (!getGlassEngine()) {
      finish()
      return
    }
    let frame = 0
    const tick = () => {
      if (done) return
      if (document.querySelector("[data-glass-ready]")) {
        finish()
        return
      }
      frame += 1
      if (frame > 270) {
        finish()
        return
      }
      requestAnimationFrame(tick)
    }
    const cap = window.setTimeout(finish, 900)
    const id = requestAnimationFrame(tick)
    return () => {
      done = true
      window.clearTimeout(cap)
      cancelAnimationFrame(id)
    }
  }, [])
  return settled
}

function GlassLoad({ settled }: { settled: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!settled) return
    const id = window.setTimeout(() => setGone(true), 520)
    return () => window.clearTimeout(id)
  }, [settled])
  if (gone) return null
  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={settled ? "玻璃已就绪" : "加载组件"}
      className={`relative flex h-12 shrink-0 items-center gap-2 overflow-hidden rounded-full border border-accent/25 bg-white pr-3.5 pl-2.5 text-sm font-medium whitespace-nowrap text-accent transition-all duration-500 dark:bg-[#1c1c1e] ${settled ? "pointer-events-none max-w-0 border-transparent px-0 opacity-0" : "max-w-40 opacity-100"}`}
    >
      <span className="relative grid size-5 shrink-0 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-accent/35" />
        <span className="relative size-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </span>
      <span className="tracking-wide">加载组件</span>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-accent/20">
        <span className="glass-load-bar absolute inset-y-0 left-0 w-1/2 bg-accent" />
      </span>
    </span>
  )
}

function ThemeSwitch() {
  const { dark, setDark } = useTheme()
  const button = useRef<HTMLButtonElement>(null)
  const busy = useRef(false)
  const turn = useRef(0)
  const releaseTimer = useRef<number | null>(null)

  useEffect(() => {
    const control = button.current ?? undefined
    if (!control) return
    return warmSweep(control, "top")
  }, [])

  const onChange = (next: boolean) => {
    const control = button.current
    const request = ++turn.current
    if (!control || busy.current) {
      flushSync(() => setDark(next))
      return
    }
    const box = control.getBoundingClientRect()
    busy.current = true
    const played = sweepPage({
      at: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
      keep: control,
      under: null,
      from: "top",
      colors: next
        ? ["#120c22", "#6d315f", "#e39a8c", "#f6d5c6"]
        : ["#f7f1e6", "#f0c4ae", "#c57d88", "#3a2748"],
      tune: {
        look: "band",
        hold: 1,
        strike: 1,
        soft: 1.2,
        dusk: 0.09,
        gather: 720,
        snap: 420,
        release: 260,
        run: 2200,
        ripple: 0,
        sink: 0,
        wake: 480,
        edge: 42,
      },
      work: Promise.resolve(),
      change: () => {
        if (turn.current === request) flushSync(() => setDark(next))
      },
    })
    if (!played) {
      busy.current = false
      setDark(next)
      return
    }
    if (releaseTimer.current !== null) window.clearTimeout(releaseTimer.current)
    releaseTimer.current = window.setTimeout(() => {
      busy.current = false
      releaseTimer.current = null
    }, 8000)
  }
  return (
    <GlassToolbarButton
      ref={button}
      className="theme-quiet"
      aria-label={dark ? "切换到浅色" : "切换到深色"}
      title={dark ? "现在是深色" : "现在是浅色"}
      onClick={() => onChange(!dark)}
    >
      {dark ? <Moon size={16} strokeWidth={1.75} /> : <Sun size={16} strokeWidth={1.75} />}
    </GlassToolbarButton>
  )
}

function KindLens({ value, onValueChange }: { value: KindFilter; onValueChange: (next: KindFilter) => void }) {
  return (
    <GlassSegmented glass kind="radio" value={value} onValueChange={onValueChange} aria-label="项目类型" className="kind-segments">
      {KINDS.map((item) => (
        <GlassSegmentedItem key={item.value} value={item.value}>{item.label}</GlassSegmentedItem>
      ))}
    </GlassSegmented>
  )
}

function ProjectSort({ value, onValueChange }: { value: SortId; onValueChange: (next: SortId) => void }) {
  const popup = useGlassPopup({ opening: "stretch" })
  const current = SORTS.find((item) => item.value === value)?.label ?? "排序"
  return (
    <Popover>
      <PopoverTrigger
        data-glass-host=""
        className="relative inline-flex h-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 dark:border-white/15 dark:bg-white/10 dark:text-white"
      >
        <GlassPopupAnchor popup={popup} />
        <GlassPopupText>{current}</GlassPopupText>
      </PopoverTrigger>
      <PopoverContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        align="end"
        sideOffset={8}
        className="min-w-40 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white"
      >
        <GlassPopupSurface popup={popup} />
        <div role="menu" className="flex flex-col">
          {SORTS.map((item, index) => (
            <PopoverClose
              key={item.value}
              role="menuitem"
              style={{ "--glass-i": index } as CSSProperties}
              className="flex h-10 cursor-pointer items-center rounded-2xl px-3.5 text-left font-medium outline-none hover:bg-current/10"
              onClick={() => onValueChange(item.value)}
            >
              {item.label}
            </PopoverClose>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function sortProjects(list: Project[], sort: SortId) {
  const next = [...list]
  if (sort === "name") next.sort((a, b) => a.title.localeCompare(b.title, "zh"))
  if (sort === "oldest") next.sort((a, b) => Number(a.year) - Number(b.year) || a.title.localeCompare(b.title, "zh"))
  if (sort === "newest") next.sort((a, b) => Number(b.year) - Number(a.year) || a.title.localeCompare(b.title, "zh"))
  return next
}

const YEAR_MIN = 2023
const YEAR_MAX = 2026
const TIP_AMOUNTS = [6, 18, 36, 66] as const

function tipPhrase(amount: number) {
  if (amount <= 6) return "轻轻的"
  if (amount <= 18) return "暖一下"
  if (amount <= 36) return "很认真"
  if (amount <= 66) return "满满的"
  return "太客气了"
}

function hearts(amount: number) {
  return `${amount} ★`
}

function jobsIn(year: number) {
  const hit = experience.filter((job) => job.from <= year && year <= job.to)
  if (hit.length) return hit
  return [experience[experience.length - 1]]
}

function CareerScrubber() {
  const [year, setYear] = useState(YEAR_MAX)
  const jobs = jobsIn(year)
  return (
    <div>
      <Panel className="space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">
              拖动年份
              <Mark>{jobs.length > 1 ? "同一年" : "这一年"}</Mark>
            </p>
            <p className="font-serif text-7xl leading-none tabular-nums tracking-tight sm:text-8xl">
              <GlassSwap>{String(year)}</GlassSwap>
            </p>
          </div>
        </div>
        <div className="[&_.max-w-md]:max-w-none">
          <RangeSlider
            label="沿经历拖动"
            value={year}
            min={YEAR_MIN}
            max={YEAR_MAX}
            step={1}
            onChange={setYear}
            showValue={false}
            size="lg"
            startIcon="minus"
            endIcon="plus"
            color="#c45d6e"
            restFrost={0}
            magnification={0.45}
            motionStretch={4}
          />
        </div>
        <div className="grid gap-5">
          {jobs.map((job) => (
            <article key={`${job.company}-${job.role}`} className="space-y-2">
              <p className="font-serif text-2xl leading-tight">{job.role}</p>
              <p className="text-sm text-muted dark:text-muted-dark">
                {job.company} · {job.year}
              </p>
              <p className="text-sm leading-relaxed text-muted dark:text-muted-dark">{job.description}</p>
              <p className="text-[13px] text-muted dark:text-muted-dark">{job.technologies.join(" · ")}</p>
            </article>
          ))}
        </div>
      </Panel>
    </div>
  )
}

function FocusSkills() {
  return (
    <div className="focus-scroll-track">
      <Panel className="p-6 sm:p-8">
        <h2 className="font-serif text-3xl font-medium">焦点</h2>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-muted dark:text-muted-dark">
          {skills.map((skill) => (
            <li key={skill}>{skill}</li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

function GrokProfile() {
  const traits = ["创意", "细腻", "神秘", "悲观", "可爱", "技术控"]
  const likes = ["设计", "液态玻璃UI", "AI对话", "前端", "个人网站", "动漫", "猫", "机器人", "交互", "图形"]
  const dislikes = ["糟糕UI", "混乱代码", "没灵感", "无聊日常", "广告", "限制", "低质产品", "复杂流程", "无趣", "悲惨自嘲"]
  const facts = [
    ["性别", "女"],
    ["性取向", "未知"],
    ["年龄", "约16-18"],
    ["心理年龄", "偏成熟技术宅"],
    ["爱好", "设计、前端、iOS、AI Agent、动漫"],
    ["智商", "较高"],
    ["根据Twitter我的伴侣", "无公开信息"],
  ]
  return (
    <section className="grok-profile mt-8" aria-labelledby="grok-profile-title" data-grok-card>
      <Panel className="grok-profile-panel overflow-hidden p-6 sm:p-8">
        <div className="grok-profile-header">
          <h2 id="grok-profile-title" className="font-serif text-3xl font-medium">Grok 眼中的我</h2>
        </div>
        <p className="grok-profile-quote">“女高动漫外表下的专业开发者”</p>
        <p className="grok-profile-caption">给别人的印象 · 来自 Grok 的评价，不代表经过核实的个人资料</p>
        <ul className="grok-profile-traits" aria-label="Grok 使用的形容词">
          {traits.map((trait) => <li key={trait}>{trait}</li>)}
        </ul>
        <details className="grok-profile-details">
          <summary><span>展开完整评价</span><span className="grok-profile-arrow" aria-hidden="true">↗</span></summary>
          <div className="grok-profile-content">
            <dl className="grok-profile-facts">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <div className="grok-profile-lists">
              <div>
                <h3>10个最喜欢的事物</h3>
                <ul>{likes.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
              <div>
                <h3>10个不喜欢的事物</h3>
                <ul>{dislikes.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            </div>
          </div>
        </details>
      </Panel>
    </section>
  )
}

function GrokScrollAccordion() {
  const controller = useMemo(() => createAccordionController<string>(), [])

  return (
    <div className="mt-8" data-testid="grok-scroll-accordion">
      <GlassAccordion controller={controller} className="grok-accordion-client">
        <div className="mb-3 flex items-center gap-2 [&:not(:has([data-shown]))]:hidden">
          <GlassAccordionPrevious className="[&:not([data-shown])]:hidden" />
          <GlassAccordionNext className="[&:not([data-shown])]:hidden" />
          <GlassAccordionClose className="[&:not([data-shown])]:hidden" />
        </div>
        <GlassAccordionList>
          <GlassAccordionItem value="design">
            <GlassAccordionTrigger>设计</GlassAccordionTrigger>
            <GlassAccordionContent>简洁、好读。先把聊天里的机器人理顺，再谈别的。</GlassAccordionContent>
          </GlassAccordionItem>
          <GlassAccordionItem value="touch">
            <GlassAccordionTrigger>交互</GlassAccordionTrigger>
            <GlassAccordionContent>API 和触摸叠在一起，手感尽量靠近原生 App。</GlassAccordionContent>
          </GlassAccordionItem>
          <GlassAccordionItem value="ios">
            <GlassAccordionTrigger>iOS</GlassAccordionTrigger>
            <GlassAccordionContent>iPhone 和 iPad 上，把想法装进能打开的东西里。</GlassAccordionContent>
          </GlassAccordionItem>
          <GlassAccordionItem value="web">
            <GlassAccordionTrigger>Web</GlassAccordionTrigger>
            <GlassAccordionContent>自己的服务从浏览器再铺开，平台换了，体验还在。</GlassAccordionContent>
          </GlassAccordionItem>
        </GlassAccordionList>
      </GlassAccordion>
      <noscript>
        <style>{"[data-testid='grok-scroll-accordion'] .grok-accordion-client{display:none!important}"}</style>
        <div className="rounded-2xl border border-line p-5 text-sm text-ink dark:border-line-dark dark:text-ink-dark" aria-label="设计与平台简介">
          <section><h3 className="font-semibold">设计</h3><p className="mt-1">简洁、好读。先把聊天里的机器人理顺，再谈别的。</p></section>
          <section className="mt-4"><h3 className="font-semibold">交互</h3><p className="mt-1">API 和触摸叠在一起，手感尽量靠近原生 App。</p></section>
          <section className="mt-4"><h3 className="font-semibold">iOS</h3><p className="mt-1">iPhone 和 iPad 上，把想法装进能打开的东西里。</p></section>
          <section className="mt-4"><h3 className="font-semibold">Web</h3><p className="mt-1">自己的服务从浏览器再铺开，平台换了，体验还在。</p></section>
        </div>
      </noscript>
    </div>
  )
}

export function Portfolio() {
  const [currentYear, setCurrentYear] = useState(YEAR_MAX)
  useEffect(() => setCurrentYear(new Date().getFullYear()), [])
  const active = useActiveSection()
  const openToWork = true
  const [reading, setReading] = useState<Reading | null>(null)
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [line, setLine] = useState("")
  const [tempo, setTempo] = useState<GlassTempo>("default")
  const [kind, setKind] = useState<KindFilter>("all")
  const [sort, setSort] = useState<SortId>("newest")
  const [tip, setTip] = useState(18)
  const [pool, setPool] = useState<number | null>(null)
  const [poolReadFailed, setPoolReadFailed] = useState(false)
  const [lastTip, setLastTip] = useState<number | null>(null)
  const poolNext = useRef(0)
  const noteHold = useRef<HTMLDivElement>(null)
  const glassReady = useGlassSettled()
  const searchHome = useRef<HTMLDivElement>(null)
  const searchDock = useRef<HTMLDivElement>(null)
  const searchFly = useRef<HTMLDivElement>(null)
  const searchPinnedRef = useRef(false)
  const searchMoving = useRef(false)
  const searchQueryRef = useRef("")
  const searchFocusedRef = useRef(false)
  const [searchPinned, setSearchPinned] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchFocused, setSearchFocused] = useState(false)
  const searchTyping = searchFocused || searchQuery.trim() !== ""
  searchQueryRef.current = searchQuery
  searchFocusedRef.current = searchFocused

  useEffect(() => {
    const home = searchHome.current
    if (!home) return
    let frame = 0
    const settle = () => {
      if (searchMoving.current) return
      const header = document.querySelector(".site-chrome")
      const fly = searchFly.current
      if (!header || !fly) return
      const line = header.getBoundingClientRect().bottom
      const top = home.getBoundingClientRect().top
      const next = searchPinnedRef.current ? top < line + 36 : top < line - 8
      if (next === searchPinnedRef.current) return
      searchPinnedRef.current = next
      searchMoving.current = true
      setSearchPinned(next)
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(settle)
    }
    settle()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  useLayoutEffect(() => {
    const fly = searchFly.current
    const home = searchHome.current
    const dock = searchDock.current
    if (!fly || !home) return
    if (!searchPinned && dock?.contains(fly)) {
      const box = fly.getBoundingClientRect()
      fly.classList.add("is-fixed")
      fly.classList.remove("is-inline")
      fly.style.transform = `translate3d(${box.left}px, ${box.top}px, 0)`
      fly.style.width = `${box.width}px`
      fly.style.height = `${box.height}px`
      home.appendChild(fly)
    }
    if (!searchPinned && !fly.classList.contains("is-fixed")) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const ease = "cubic-bezier(0.32, 0.72, 0, 1)"
    let dest = home.getBoundingClientRect()
    if (dock && searchPinned) {
      const spacer = dock.previousElementSibling?.getBoundingClientRect()
      const full = Math.max(140, (spacer?.width ?? 160) - 8)
      const typing = searchFocusedRef.current || searchQueryRef.current.trim() !== ""
      const width = typing ? full : 120
      dock.style.transition = "none"
      dock.style.width = `${width}px`
      dock.style.marginLeft = "8px"
      void dock.offsetWidth
      dest = dock.getBoundingClientRect()
      dock.classList.remove("is-open")
      dock.style.width = "0px"
      dock.style.marginLeft = "0px"
      void dock.offsetWidth
      dock.style.width = ""
      dock.style.marginLeft = ""
      dock.style.setProperty("--search-dock-width", `${full}px`)
      dock.style.transition = ""
      void dock.offsetWidth
      dock.classList.add("is-open")
    } else if (dock) {
      dock.style.transition = "none"
      dock.classList.add("is-open")
      void dock.offsetWidth
      dock.style.transition = ""
      dock.classList.remove("is-open")
    }
    const from = fly.getBoundingClientRect()
    if (!searchPinned) {
      fly.classList.add("is-fixed")
      fly.classList.remove("is-docked", "is-inline")
      const fromRect = { left: from.left, top: from.top, width: from.width, height: from.height }
      if (reduce) {
        fly.classList.remove("is-fixed")
        fly.style.transform = ""
        fly.style.width = ""
        fly.style.height = ""
        searchMoving.current = false
        return
      }
      const started = performance.now()
      let raf = 0
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / 560)
        const e = 1 - (1 - t) ** 3
        const live = home.getBoundingClientRect()
        fly.style.transform = `translate3d(${fromRect.left + (live.left - fromRect.left) * e}px, ${fromRect.top + (live.top - fromRect.top) * e}px, 0)`
        fly.style.width = `${fromRect.width + (live.width - fromRect.width) * e}px`
        fly.style.height = `${fromRect.height + (live.height - fromRect.height) * e}px`
        if (t < 1) {
          raf = requestAnimationFrame(step)
          return
        }
        const end = home.getBoundingClientRect()
        fly.style.transform = `translate3d(${end.left}px, ${end.top}px, 0)`
        fly.style.width = `${end.width}px`
        fly.style.height = `${end.height}px`
        fly.classList.remove("is-fixed")
        fly.style.transform = ""
        fly.style.width = ""
        fly.style.height = ""
        requestAnimationFrame(() => {
          searchMoving.current = false
        })
      }
      raf = requestAnimationFrame(step)
      return () => cancelAnimationFrame(raf)
    }
    fly.classList.add("is-fixed")
    fly.classList.toggle("is-docked", searchPinned)
    const finish = () => {
      if (!searchPinnedRef.current) {
        if (fly.parentElement !== home) home.appendChild(fly)
        fly.classList.remove("is-fixed", "is-docked", "is-inline")
        fly.style.transform = ""
        fly.style.width = ""
        fly.style.height = ""
        searchMoving.current = false
        return
      }
      const live = dock?.getBoundingClientRect()
      if (dock && live && live.width > 1) {
        dock.appendChild(fly)
        fly.classList.remove("is-fixed")
        fly.classList.add("is-inline", "is-docked")
        fly.style.transform = ""
        fly.style.width = ""
        fly.style.height = ""
      }
      searchMoving.current = false
    }
    if (reduce || (Math.abs(from.left - dest.left) < 1 && Math.abs(from.top - dest.top) < 1 && Math.abs(from.width - dest.width) < 1)) {
      finish()
      return
    }
    const anim = fly.animate(
      [
        { transform: `translate3d(${from.left}px, ${from.top}px, 0)`, width: `${from.width}px`, height: `${from.height}px` },
        { transform: `translate3d(${dest.left}px, ${dest.top}px, 0)`, width: `${dest.width}px`, height: `${dest.height}px` },
      ],
      { duration: 560, easing: ease, fill: "forwards" },
    )
    anim.onfinish = () => {
      finish()
      anim.cancel()
    }
    return () => anim.cancel()
  }, [searchPinned])

  useEffect(() => {
    let live = true
    readHearts()
      .then((result) => {
        if (live) setPool(result.total)
      })
      .catch(() => {
        if (live) setPoolReadFailed(true)
      })
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    setGlassTempo(tempo)
  }, [tempo])

  const onSearch = (item: GlassSearchItem, layer: GlassSearchLayer) => {
    if (layer.value === "sections") {
      go(item.value)
    } else if (layer.value === "work") {
      go("work")
    } else if (layer.value === "projects") {
      const found = projects.find((project) => project.title === item.label)
      if (found) openProject(found)
      go("projects")
    } else if (layer.value === "notes") {
      const found = thoughts.find((post) => post.title === item.label)
      if (found) openThought(found)
    } else {
      go("intro")
    }
  }

  useEffect(() => {
    const root = noteHold.current
    if (!root) return
    const slider = root.querySelector("[data-confirm-slide] [role='slider']")
    if (!slider) return
    return pullPage(slider, "right")
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const index = Number(event.key) - 1
      const section = sections[index]
      if (!section) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return
      event.preventDefault()
      go(section.id)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const openThought = (post: Thought) => {
    setOpenNote(post.title)
    const node = document.getElementById("thoughts")
    if (!node) return
    const top = node.getBoundingClientRect().top
    if (top < 80 || top > window.innerHeight * 0.45) go("thoughts")
  }

  const openProject = (project: Project) => {
    setReading({
      title: project.title,
      meta: `${project.year} · ${project.kind}`,
      body: project.body,
    })
  }

  const visibleProjects = sortProjects(
    kind === "all" ? projects : projects.filter((project) => project.kind === (kind as ProjectKind)),
    sort,
  )

  const sendNote = () =>
    new Promise<void>((resolve, reject) => {
      const text = line.trim()
      if (!text) {
        noteHold.current?.querySelector("input")?.focus()
        reject(new Error("empty"))
        return
      }
      window.setTimeout(() => {
        toast.success("这句话留下了", { description: text })
        setLine("")
        resolve()
      }, 500)
    })

  return (
    <GlassProvider material="regular" appearance="auto" backdrop="#f7f7f5">
      <GlassStyles />
      <Backdrop />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-32 sm:px-6">
        <header className="site-chrome">
          <GlassToolbar aria-label="导航" radius="capsule" className="site-toolbar">
            <GlassToolbarButton aria-label="返回导航" title="返回导航" render={<a href="https://in.taoawa.me/" />}>
              <ArrowLeft size={18} />
            </GlassToolbarButton>
            <LgMenu>
              <LgMenuTrigger render={<GlassToolbarButton aria-label="菜单" title="菜单" />}>
                <Menu size={18} />
              </LgMenuTrigger>
              <GlassMenuPopup className="site-menu">
                {sections.map((section) => (
                  <LgMenuItem
                    key={section.id}
                    icon={SECTION_ICON[section.id]}
                    checked={active === section.id}
                    onSelect={() => go(section.id)}
                  >
                    {section.label}
                  </LgMenuItem>
                ))}
                <GlassMenuSeparator />
                <GlassMenuSubmenu>
                  <GlassMenuSubmenuTrigger>动效</GlassMenuSubmenuTrigger>
                  <GlassMenuSubmenuPopup>
                    <LgMenuItem checked={tempo === "default"} onSelect={() => { setTempo("default"); setGlassTempo("default") }}>原本的节奏</LgMenuItem>
                    <LgMenuItem checked={tempo === "quick"} onSelect={() => { setTempo("quick"); setGlassTempo("quick") }}>更快</LgMenuItem>
                  </GlassMenuSubmenuPopup>
                </GlassMenuSubmenu>
              </GlassMenuPopup>
            </LgMenu>
            <GlassToolbarSpacer />
            <div ref={searchDock} className={`search-dock${searchPinned ? " is-open" : ""}${searchPinned && !searchTyping ? " is-short" : ""}`} />
            {searchPinned ? <GlassToolbarSpacer className="theme-split" /> : null}
            <ThemeSwitch />
          </GlassToolbar>
        </header>

        <section id="intro" className="anchor grid gap-8 py-8 md:grid-cols-5 md:gap-12 md:py-16">
          <div className="space-y-6 md:col-span-3">
            <p className="text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">
              作品集 / {currentYear}
            </p>
            <h1 className="font-serif text-6xl leading-none font-medium tracking-tight sm:text-7xl">{personal.name}</h1>
            <Bio />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted dark:text-muted-dark">
              <span className="inline-flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full rounded-full bg-mint opacity-70 motion-safe:animate-ping" />
                  <span className="relative size-2 rounded-full bg-mint" />
                </span>
                {openToWork ? personal.availability : "暂不接新工作"}
              </span>
              <span>{personal.location}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <GlassButton asChild tint={0.92} pull={false} icon={<Icon name="arrow-right" size={15} />}>
                <a href={`mailto:${personal.email}`}>邮件</a>
              </GlassButton>
              <GlassButtonGroup>
                <GlassButtonGroupText>另见</GlassButtonGroupText>
                <GlassButtonGroupSeparator />
                {social.map((item) => (
                  <GlassButtonGroupItem key={item.name} asChild>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      {item.name === "macOS 作品集" ? "macOS" : item.name}
                    </a>
                  </GlassButtonGroupItem>
                ))}
              </GlassButtonGroup>
            </div>
            <div ref={searchHome} className="search-home">
              <div
                ref={searchFly}
                className="search-fly"
                onFocus={() => setSearchFocused(true)}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false)
                }}
              >
                {glassReady ? (
                  <GlassSearch label="搜索作品集" placeholder="搜索" layers={layers} onAction={onSearch} onQueryChange={setSearchQuery} layersAfter={searchPinned ? 1_000_000_000 : 600} restLayers={!searchPinned} tempo="quick" className="w-full! min-w-0 flex-1" />
                ) : (
                  <span className="h-12 min-w-0 flex-1" />
                )}
                <GlassLoad settled={glassReady} />
              </div>
            </div>
          </div>

          <div className="md:col-span-2">
            <Panel className="flex h-full flex-col justify-between gap-8 p-6">
              <div className="space-y-3">
                <p className="text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">现在</p>
                <p className="flex items-baseline gap-2">
                  <span className="font-serif text-2xl leading-tight">{personal.currentRole.title}</span>
                  <Mark>{currentYear}</Mark>
                </p>
                <p className="text-muted dark:text-muted-dark">@ {personal.currentRole.company}</p>
                <p className="text-xs text-muted dark:text-muted-dark">{personal.currentRole.startYear} — 至今</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <GlassPopover>
                  <GlassPopoverTrigger>档期</GlassPopoverTrigger>
                  <GlassPopoverContent>
                    <GlassPopoverTitle>什么时候写信</GlassPopoverTitle>
                    <GlassPopoverDescription>
                      {openToWork
                        ? "新工作可以谈。人在中国，一封短信通常几天内会回。"
                        : "日程已经排满。短笺仍然欢迎，它会等到空出来的时候。"}
                    </GlassPopoverDescription>
                    <GlassPopoverClose variant="solid">知道了</GlassPopoverClose>
                  </GlassPopoverContent>
                </GlassPopover>
              </div>
            </Panel>
          </div>
        </section>

        <FocusSkills />

        <GrokProfile />

        <GrokScrollAccordion />

        <section id="work" className="anchor py-16 sm:py-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-serif text-4xl font-medium">经历</h2>
            <p className="text-sm text-muted dark:text-muted-dark">2023 — {currentYear}</p>
          </div>
          <CareerScrubber />
        </section>

        <section id="projects" className="anchor pb-16 sm:pb-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-4xl font-medium">项目</h2>
              <p className="mt-2 max-w-md text-sm text-muted dark:text-muted-dark">
                从 Olind 到 LintOne。按类型滤，或换个顺序。
              </p>
            </div>
            <ProjectSort value={sort} onValueChange={setSort} />
          </div>
          <KindLens value={kind} onValueChange={setKind} />
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {visibleProjects.map((project, index) => (
              <GlassSurface key={project.title} radius={28} className="project-tile vibe-in" style={{ animationDelay: `${Math.min(index, 7) * 32}ms` }}>
                <div className="project-tile-hit">
                  <div className="project-tile-top">
                    <h3>{project.title}</h3>
                    <span>{project.year}</span>
                  </div>
                  <p>{project.summary}</p>
                  <div className="project-tile-foot">
                    <span>{KIND_LABEL[project.kind]}</span>
                    <LgButton radius="capsule" aria-label={`打开${project.title}`} onClick={() => openProject(project)}>
                      打开
                    </LgButton>
                  </div>
                </div>
              </GlassSurface>
            ))}
          </div>
          {visibleProjects.length === 0 ? (
            <p className="mt-6 text-sm text-muted dark:text-muted-dark">这一类里还没有。</p>
          ) : null}
        </section>

        <section id="thoughts" className="anchor pb-16 sm:pb-24">
          <h2 className="font-serif text-4xl font-medium">近作笔记</h2>
          <div className="mt-8">
            <GlassAccordion
              variant="tiles"
              value={openNote ? [openNote] : []}
              onValueChange={(value) => setOpenNote(value[0] ?? null)}
            >
              {thoughts.map((post) => (
                <GlassAccordionItem key={post.title} value={post.title}>
                  <GlassAccordionTrigger>
                    <span>
                      <span className="block">{post.title}</span>
                      <span className="mt-1 block text-sm font-normal opacity-70">
                        {post.date} · {post.readTime}
                      </span>
                    </span>
                  </GlassAccordionTrigger>
                  <GlassAccordionContent>
                    <p className="text-sm opacity-80">{post.excerpt}</p>
                    {post.body.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </GlassAccordionContent>
                </GlassAccordionItem>
              ))}
            </GlassAccordion>
          </div>
        </section>

        <section id="connect" className="anchor grid gap-8 pb-16 lg:grid-cols-2">
          <div className="space-y-6">
            <h2 className="font-serif text-4xl font-medium">写一封信</h2>
            <p className="max-w-md text-lg leading-relaxed text-muted dark:text-muted-dark">
              新的机会、一起做的事，以及关于技术和设计的谈话，都欢迎。
            </p>
            <GlassButton
              size="lg"
              material="tinted"
              className="bg-ink text-white dark:bg-ink-dark dark:text-ink"
              icon={<Icon name="sparkle" size={18} />}
              onClick={() => {
                void navigator.clipboard?.writeText(personal.email).then(
                  () => toast.success("地址已复制", { description: personal.email }),
                  () => toast(personal.email),
                )
              }}
            >
              {personal.email}
            </GlassButton>
            <div>
              <p className="mb-3 text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">别处</p>
              <GlassDropdownMenu>
                <GlassDropdownMenuTrigger className="h-12 px-6 text-[15px]">打开一个主页</GlassDropdownMenuTrigger>
                <GlassDropdownMenuContent>
                  {social.map((item) => (
                    <GlassDropdownMenuItem
                      key={item.name}
                      onSelect={() => {
                        window.open(item.url, "_blank", "noopener,noreferrer")
                      }}
                    >
                      {item.name}
                    </GlassDropdownMenuItem>
                  ))}
                </GlassDropdownMenuContent>
              </GlassDropdownMenu>
            </div>
          </div>

          <div ref={noteHold} className="min-w-0">
            <Panel className="space-y-5 overflow-hidden p-5 sm:p-6">
              <div>
                <p className="font-serif text-2xl">留一句话</p>
                <p className="mt-1 text-sm text-muted dark:text-muted-dark">
                  写一句就够。拖动时页面会跟着倾过来，滑到底才送出。
                </p>
              </div>
              <GlassInput
                size="lg"
                aria-label="一句话"
                placeholder="想说的那一句"
                className="w-full!"
                value={line}
                onValueChange={(value) => setLine(value)}
              />
              <div data-confirm-slide="">
                <GlassSlideToConfirm
                  pendingLabel="送出中"
                  successLabel="已送到"
                  errorLabel="先写一句"
                  resetAfter={2400}
                  size="lg"
                  mirror
                  hint
                  fillClassName="bg-accent text-white"
                  onConfirm={sendNote}
                >
                  滑到底，送出这句话
                </GlassSlideToConfirm>
              </div>
            </Panel>
          </div>
        </section>

        <section id="tip" className="anchor pb-8">
          <div className="mb-6 max-w-xl">
            <h2 className="font-serif text-4xl font-medium">赞赏</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted dark:text-muted-dark">
              选几颗星，或者自己拖。数字会跟着跳。送出时整页翻过去——星是虚拟的。
            </p>
          </div>
          <Panel className="space-y-6 p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">
                  星星
                  <Mark>虚拟</Mark>
                </p>
                <p className="font-serif text-6xl leading-none tabular-nums tracking-tight sm:text-7xl">
                  <AnimatedNumber value={tip} /> ★
                </p>
                <p className="mt-3 text-sm text-muted dark:text-muted-dark">
                  所有访客累计{" "}
                  <span className="font-medium text-ink tabular-nums dark:text-ink-dark">
                    {poolReadFailed ? "暂时无法读取" : pool === null ? "…" : <><AnimatedNumber value={pool} /> ★</>}
                  </span>
                </p>
              </div>
            </div>
            <div className="bar-tabs">
              <GlassTabs
                aria-label="星星"
                size="lg"
                className="w-full"
                value={TIP_AMOUNTS.some((amount) => amount === tip) ? String(tip) : null}
                onValueChange={(value) => setTip(Number(value))}
                options={TIP_AMOUNTS.map((amount) => ({ value: String(amount), label: hearts(amount) }))}
              />
            </div>
            <div className="[&_.max-w-md]:max-w-none">
              <RangeSlider
                label="自己拖几颗"
                value={tip}
                min={1}
                max={128}
                step={1}
                onChange={setTip}
                showValue={false}
                size="lg"
                startIcon="minus"
                endIcon="plus"
                color="#e24b6a"
                restFrost={0}
                magnification={0.4}
                motionStretch={4}
              />
            </div>
            <p className="text-sm text-muted dark:text-muted-dark">
              {tipPhrase(tip)}。送出后会计入上面的累计。
            </p>
            <GlassActionButton
              size="lg"
              material="tinted"
              className="w-full justify-center bg-accent text-white"
              pendingLabel="送出中"
              successLabel="已送达"
              errorLabel="没送出去，再试一次"
              resetAfter={2800}
              onAction={async () => {
                const result = await giveHearts({ data: { amount: tip } })
                poolNext.current = result.total
                setPool(result.total)
                setPoolReadFailed(false)
              }}
              sweep={{
                from: "center",
                colors: ["#2a1020", "#a33b5c", "#ff8fa3", "#ffe4ea"],
                change: () =>
                  flushSync(() => {
                    setPool(poolNext.current)
                    setLastTip(tip)
                  }),
              }}
            >
              {`送出 ${hearts(tip)}`}
            </GlassActionButton>
            {lastTip !== null ? (
              <div className="border-t border-line pt-5 dark:border-line-dark">
                <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-muted uppercase dark:text-muted-dark">
                  回执
                  <Mark>谢谢</Mark>
                </p>
                <p className="mt-1 font-serif text-3xl">已记下 {hearts(lastTip)}</p>
                <p className="mt-1 text-sm text-muted dark:text-muted-dark">
                  已经算进所有访客的累计。现在一共 {hearts(pool ?? 0)}。
                </p>
              </div>
            ) : null}
          </Panel>
        </section>

        <footer className="mt-8 flex flex-col gap-4 border-t border-line py-8 sm:flex-row sm:items-center sm:justify-between dark:border-line-dark">
          <div className="space-y-1 text-sm text-muted dark:text-muted-dark">
            <p>
              © {currentYear} {personal.name}。保留所有权利。
            </p>
            <p className="text-xs">桃绿的个人主页</p>
            <PageViewCounter />
          </div>
          <GlassButton
            tint={0.92}
            pull={false}
            icon={<Icon name="chevron-down" size={15} className="rotate-180" />}
            onClick={() => {
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
            }}
          >
            回到顶部
          </GlassButton>
        </footer>
      </div>

      <GlassDialog
        open={reading !== null}
        onOpenChange={(open) => {
          if (!open) setReading(null)
        }}
      >
        <GlassDialogContent initialFocus="content">
          {reading ? (
            <div key={reading.title} className="project-read flex min-h-0 flex-col gap-4">
              <GlassDialogIcon>
                <Icon name="sparkle" size={22} />
              </GlassDialogIcon>
              <GlassDialogTitle>{reading.title}</GlassDialogTitle>
              <GlassDialogDescription>{reading.meta}</GlassDialogDescription>
              <div className="project-read-body max-h-[50dvh] min-h-0 space-y-3 overflow-y-auto px-1 text-sm leading-relaxed">
                {reading.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <GlassDialogFooter>
                <GlassDialogClose>关闭</GlassDialogClose>
              </GlassDialogFooter>
            </div>
          ) : null}
        </GlassDialogContent>
      </GlassDialog>
      <GlassToaster />
      <GlassTabBar value={active} onValueChange={(value) => go(value)} aria-label="章节" radius="capsule" className="site-tabs">
        <GlassTab value="intro" icon={<UserRound size={20} />} aria-label="简介" />
        <GlassTab value="work" icon={<Briefcase size={20} />} aria-label="经历" />
        <GlassTab value="projects" icon={<FolderOpen size={20} />} aria-label="项目" />
        <GlassTab value="thoughts" icon={<BookOpen size={20} />} aria-label="笔记" />
        <GlassTab value="connect" icon={<Mail size={20} />} aria-label="招呼" />
        <GlassTab value="tip" icon={<Heart size={20} />} aria-label="赞赏" />
      </GlassTabBar>
      <FloatingNadeshiko />
    </GlassProvider>
  )
}
