import { SECTIONS, analyticsOf } from './variables'
import { RANGES, STATS } from './summary'
import { PERIODS } from './trackers'

// What the dashboard shows. An item is a tracker (its summary card and graph) or one analytics section of a tracker.
//   view: 'favorites' shows the starred items, 'all' shows every tracker
//   favorites: the starred item keys, or null meaning "every tracker" (the default before anything is starred)
//   pinned: item keys shown first, in the order they were pinned
//   summaries: per tracker, what its card summarizes ({ field, stat, range }); missing means the tracker's own default
//   periods: per tracker, which timeline its graph shows (daily, weekly, monthly, yearly)
export const DEFAULT_PREFS = { view: 'favorites', favorites: null, pinned: [], summaries: {}, periods: {} }

export const trackerItem = (trackerId) => `t:${trackerId}`
export const widgetItem = (trackerId, section) => `a:${trackerId}:${section}`

// Every item the person could put on the dashboard, in tracker order
export function availableItems(trackers) {
  return trackers.flatMap((tracker) => [
    { key: trackerItem(tracker.id), kind: 'tracker', trackerId: tracker.id, label: tracker.name },
    ...SECTIONS
      .filter((section) => analyticsOf(tracker)[section.id] && (section.id !== 'heatmap' || tracker.fields.some((field) => field.type === 'scale')))
      .map((section) => ({ key: widgetItem(tracker.id, section.id), kind: 'analytics', trackerId: tracker.id, section: section.id, label: `${tracker.name}: ${section.label}` })),
  ])
}

// Cleans up saved preferences (they come from the account, and trackers may have been deleted since)
export function normalizePrefs(value, trackers) {
  const keys = new Set(availableItems(trackers).map((item) => item.key))
  const list = (items) => (Array.isArray(items) ? [...new Set(items)].filter((key) => keys.has(key)) : [])
  const favorites = Array.isArray(value?.favorites) ? list(value.favorites) : null
  const pinned = list(value?.pinned).filter((key) => favorites === null ? key.startsWith('t:') : favorites.includes(key))
  const ids = new Set(trackers.map((tracker) => String(tracker.id)))
  const summaries = {}
  for (const [id, s] of Object.entries(value?.summaries ?? {})) {
    if (ids.has(id) && s?.field !== undefined && STATS.some((x) => x.id === s.stat) && RANGES.some((r) => r.id === s.range)) {
      summaries[id] = { field: s.field, stat: String(s.stat), range: s.range }
    }
  }
  const periods = {}
  for (const [id, p] of Object.entries(value?.periods ?? {})) {
    if (ids.has(id) && p !== 'daily' && PERIODS.some((x) => x.id === p)) periods[id] = p
  }
  return { view: value?.view === 'all' ? 'all' : 'favorites', favorites, pinned, summaries, periods }
}

export const isFavorite = (prefs, key) => (prefs.favorites === null ? key.startsWith('t:') : prefs.favorites.includes(key))

// "Everything" written out, so one item can be removed from it
const materialize = (prefs, trackers) => prefs.favorites ?? availableItems(trackers).filter((item) => item.kind === 'tracker').map((item) => item.key)

export function toggleFavorite(prefs, key, trackers) {
  const favorites = materialize(prefs, trackers)
  const on = favorites.includes(key)
  return {
    ...prefs,
    favorites: on ? favorites.filter((k) => k !== key) : [...favorites, key],
    pinned: on ? prefs.pinned.filter((k) => k !== key) : prefs.pinned, // an item that is no longer shown can't stay pinned
  }
}

// Pinning also stars the item
export function togglePin(prefs, key, trackers) {
  if (prefs.pinned.includes(key)) return { ...prefs, pinned: prefs.pinned.filter((k) => k !== key) }
  const favorites = materialize(prefs, trackers)
  return { ...prefs, favorites: favorites.includes(key) ? favorites : [...favorites, key], pinned: [...prefs.pinned, key] }
}

// The items to draw, pinned ones first
export function visibleItems(prefs, trackers) {
  const items = availableItems(trackers)
  const shown = prefs.view === 'all' ? items.filter((item) => item.kind === 'tracker') : items.filter((item) => isFavorite(prefs, item.key))
  const rank = (item) => { const at = prefs.pinned.indexOf(item.key); return at === -1 ? Infinity : at }
  return shown.map((item, i) => ({ item, i })).sort((a, b) => (rank(a.item) - rank(b.item)) || (a.i - b.i)).map(({ item }) => ({ ...item, pinned: prefs.pinned.includes(item.key) }))
}
