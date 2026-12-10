import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { layoutTabs } from '../utils/tabLayout'

const tabClass = (active) => `py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
  active ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
}`

// The tab row. Tabs that don't fit collapse into a "More" menu instead of a sideways scrollbar.
//   before: tabs before the trackers; trackers: [{id, label, color, name}]; after: tabs on the right
function TabBar({ before, trackers, after, active, onSelect }) {
  const box = useRef(null)
  const measurer = useRef(null)
  const moreButton = useRef(null)
  const [width, setWidth] = useState(0)
  const [sizes, setSizes] = useState(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [where, setWhere] = useState({ left: 8, top: 0 })
  const gap = width < 640 ? 16 : 32

  // Tab widths come from a hidden copy of every tab, so they match what is drawn
  useLayoutEffect(() => {
    const read = (key) => Number(measurer.current?.querySelector(`[data-m="${key}"]`)?.getBoundingClientRect().width ?? 0)
    const next = {
      dashboard: read('before'),
      plus: 32,
      more: read('more'),
      trackers: trackers.map((t) => read(`t:${t.id}`)),
      right: after.map((t) => read(`a:${t.id}`)),
    }
    setSizes((old) => (old && JSON.stringify(old) === JSON.stringify(next) ? old : next))
  })

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return undefined
    setWidth(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => setWidth(el.getBoundingClientRect().width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const activeIndex = trackers.findIndex((t) => t.id === active)
  const layout = useMemo(
    // Widths measured for a different set of tabs (one was just added or removed) are out of date until the next measurement
    () => (sizes && sizes.trackers.length === trackers.length ? layoutTabs({ width, gap, sizes, active: activeIndex }) : { visible: trackers.map((_, i) => i), overflow: [], rightInMenu: false }),
    [sizes, width, gap, activeIndex, trackers.length],
  )

  const close = () => { setOpen(false); setQuery('') }
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') { close(); moreButton.current?.focus() } }
    const onDown = (e) => { if (!e.target.closest?.('[data-more]')) close() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('resize', close)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown); window.removeEventListener('resize', close) }
  }, [open])

  const toggleMenu = () => {
    if (!open) {
      const r = moreButton.current.getBoundingClientRect()
      const menuWidth = Math.min(256, window.innerWidth - 16)
      setWhere({ left: Math.max(8, Math.min(r.left, window.innerWidth - menuWidth - 8)), top: r.bottom + 4, width: menuWidth })
    }
    setOpen(!open)
    setQuery('')
  }

  const menuItems = [
    ...layout.overflow.map((i) => trackers[i]),
    ...(layout.rightInMenu ? after : []),
  ]
  const q = query.trim().toLowerCase()
  const shownItems = menuItems.filter((t) => !q || (t.name ?? '').toLowerCase().includes(q))
  const hasMore = layout.overflow.length > 0 || layout.rightInMenu
  const moreActive = layout.rightInMenu && after.some((t) => t.id === active)
  const rightInline = !layout.rightInMenu

  const tab = (t, extra = '') => (
    <button
      key={t.id}
      data-tour-tab={t.id}
      onClick={() => onSelect(t.id)}
      style={t.color && active === t.id ? { borderColor: t.color } : undefined}
      className={`${tabClass(active === t.id)} ${extra}`}
    >
      {t.label}
    </button>
  )

  return (
    <>
      <nav ref={box} data-tour="tabs" className="flex" style={{ columnGap: gap }}>
        {before.map((t) => tab(t))}
        {layout.visible.map((i) => tab(trackers[i]))}
        {hasMore && (
          <div data-more className="shrink-0">
            <button
              ref={moreButton}
              data-tour="more"
              onClick={toggleMenu}
              aria-haspopup="menu"
              aria-expanded={open}
              className={tabClass(moreActive)}
            >
              More{menuItems.length > 0 ? ` (${menuItems.length})` : ''} ▾
            </button>
            {open && (
              <div
                role="menu"
                aria-label="More tabs"
                data-testid="more-menu"
                style={{ position: 'fixed', left: where.left, top: where.top, width: where.width }}
                className="z-30 max-h-80 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg py-1"
              >
                {menuItems.length > 8 && (
                  <input
                    type="search"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search tabs"
                    aria-label="Search tabs"
                    className="mx-2 mb-1 mt-1 w-[calc(100%-1rem)] border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                )}
                {shownItems.map((t) => (
                  <button
                    key={t.id}
                    role="menuitem"
                    onClick={() => { onSelect(t.id); close() }}
                    className={`block w-full text-left px-4 py-2 text-sm truncate ${active === t.id ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    {t.label}
                  </button>
                ))}
                {shownItems.length === 0 && <p className="px-4 py-2 text-sm text-gray-500">No match</p>}
              </div>
            )}
          </div>
        )}
        <button
          data-tour="add"
          onClick={() => onSelect('new-tracker')}
          aria-label="Add tracker"
          title="Add tracker"
          className={`tap-exempt self-center shrink-0 w-8 h-8 rounded-full border text-xl leading-none flex items-center justify-center pb-[3px] transition-colors ${
            active === 'new-tracker'
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'border-indigo-300 text-indigo-600 hover:bg-indigo-50'
          }`}
        >
          +
        </button>
        {rightInline && after.map((t, i) => tab(t, i === 0 ? 'ml-auto' : ''))}
      </nav>

      {/* Hidden copy of every tab, only used to measure how wide each one is */}
      <div ref={measurer} aria-hidden="true" className="absolute left-0 top-0 h-0 overflow-hidden invisible pointer-events-none whitespace-nowrap">
        <span data-m="before" className={`inline-block ${tabClass(false)}`}>{before[0].label}</span>
        <span data-m="more" className={`inline-block ${tabClass(false)}`}>More ({Math.max(trackers.length, 1)}) ▾</span>
        {trackers.map((t) => <span key={t.id} data-m={`t:${t.id}`} className={`inline-block ${tabClass(false)}`}>{t.label}</span>)}
        {after.map((t) => <span key={t.id} data-m={`a:${t.id}`} className={`inline-block ${tabClass(false)}`}>{t.label}</span>)}
      </div>
    </>
  )
}

export default TabBar
