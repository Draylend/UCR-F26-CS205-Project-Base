// What a dashboard card can say about a tracker: pick a field, a statistic and a time range.
import { DEFAULT_GRAPH } from './trackers'
import { byCreatedAsc } from './helpers'

export const SUMMARY_FIELD_TYPES = ['number', 'scale', 'checkbox', 'duration']

export const RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
]

export const STATS = [
  { id: 'total', label: 'Total' },
  { id: 'avgEntry', label: 'Average per entry' },
  { id: 'avgDay', label: 'Average per day logged' },
  { id: 'max', label: 'Highest' },
  { id: 'min', label: 'Lowest' },
  { id: 'latest', label: 'Most recent' },
  { id: 'days', label: 'Days logged' },
]

// A tracker with no numbers can still be counted
const COUNT_STATS = [
  { id: 'total', label: 'Number of entries' },
  { id: 'days', label: 'Days logged' },
  { id: 'avgDay', label: 'Entries per day logged' },
]

export const statsFor = (field) => (field === 'count' ? COUNT_STATS : STATS)

// The fields a summary can use, with "count" (how many entries) always available
export function summaryFields(tracker) {
  return [
    { id: 'count', label: 'Entries (count)' },
    ...tracker.fields.filter((f) => SUMMARY_FIELD_TYPES.includes(f.type)).map((f) => ({ id: f.id, label: f.label })),
  ]
}

export const parseDate = (text) => {
  const [m, d, y] = text.split('/').map(Number)
  return new Date(y, m - 1, d)
}

// What the card showed before it was configurable: it follows the tracker's graph setting
export function defaultSummary(tracker) {
  const graph = tracker.graph ?? DEFAULT_GRAPH
  const field = summaryFields(tracker).some((f) => f.id === graph.source) ? graph.source : 'count'
  return { field, stat: field !== 'count' && graph.agg === 'avg' ? 'avgEntry' : 'total', range: graph.days === 30 ? '30d' : '7d' }
}

// A saved choice only counts if it still makes sense (the field may have been deleted since)
export function resolveSummary(tracker, saved) {
  const base = defaultSummary(tracker)
  if (!saved) return base
  // Field ids can be numbers or text, and a <select> hands back text, so compare as text
  const field = summaryFields(tracker).find((f) => String(f.id) === String(saved.field))?.id ?? base.field
  const stat = statsFor(field).some((s) => s.id === saved.stat) ? saved.stat : 'total'
  const range = RANGES.some((r) => r.id === saved.range) ? saved.range : base.range
  return { field, stat, range }
}

function rangeStart(range, today) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (range === 'today') return day
  if (range === '7d' || range === '30d') { day.setDate(day.getDate() - (range === '7d' ? 6 : 29)); return day }
  if (range === 'month') return new Date(day.getFullYear(), day.getMonth(), 1)
  if (range === 'year') return new Date(day.getFullYear(), 0, 1)
  return null
}

const round = (n) => Number(n.toFixed(2))

// Returns { text, label } where text is the number to show ("—" when there is nothing to summarize)
export function computeSummary(tracker, entries, saved, today = new Date()) {
  const cfg = resolveSummary(tracker, saved)
  const field = tracker.fields.find((f) => f.id === cfg.field)
  const start = rangeStart(cfg.range, today)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const inRange = entries
    .filter((e) => e.trackerId === tracker.id)
    .filter((e) => { const d = parseDate(e.date); return (!start || d >= start) && d <= end })
    .filter((e) => !field || e.values[field.id] !== undefined)
  const rangeLabel = RANGES.find((r) => r.id === cfg.range).label.toLowerCase()
  const statLabel = statsFor(cfg.field).find((s) => s.id === cfg.stat).label
  const label = `${statLabel}${field && field.label !== tracker.name ? ` · ${field.label}` : ''} · ${rangeLabel}`

  const days = new Set(inRange.map((e) => e.date)).size
  if (cfg.stat === 'days') return { text: String(days), label, cfg }
  if (!field) {
    // counting entries
    if (cfg.stat === 'avgDay') return { text: days ? String(round(inRange.length / days)) : '—', label, cfg }
    return { text: String(inRange.length), label, cfg }
  }

  const nums = inRange.map((e) => ({ n: Number(e.values[field.id]), e }))
  if (nums.length === 0) return { text: '—', label, cfg }
  const sum = nums.reduce((t, x) => t + x.n, 0)
  const pct = field.type === 'checkbox'
  const unit = field.type === 'duration' ? ' hrs' : field.type === 'number' && field.unit ? ` ${field.unit}` : ''
  // Yes/No counts as 1/0, so an average is the share of "Yes" answers
  const show = (n, asRate) => (pct && asRate ? `${Math.round(n * 100)}%` : `${round(n)}${pct ? '' : unit}`)

  let text
  if (cfg.stat === 'total') text = show(sum, false)
  else if (cfg.stat === 'avgEntry') text = show(sum / nums.length, true)
  else if (cfg.stat === 'avgDay') text = show(sum / days, false)
  else if (cfg.stat === 'max') text = show(Math.max(...nums.map((x) => x.n)), true)
  else if (cfg.stat === 'min') text = show(Math.min(...nums.map((x) => x.n)), true)
  else if (pct && cfg.stat === 'latest') {
    text = [...nums].sort((a, b) => (parseDate(a.e.date) - parseDate(b.e.date)) || byCreatedAsc(a.e, b.e)).pop().n ? 'Yes' : 'No'
  } else {
    const latest = [...nums].sort((a, b) => (parseDate(a.e.date) - parseDate(b.e.date)) || byCreatedAsc(a.e, b.e)).pop()
    text = show(latest.n, false)
  }
  return { text, label, cfg }
}
