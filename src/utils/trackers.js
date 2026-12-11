import { formatInputDate, formatClock, getLastNDays } from './helpers'

export const PERIODS = [
  { id: 'daily', label: 'Daily', title: (days) => `Last ${days} days`, unit: 'day' },
  { id: 'weekly', label: 'Weekly', title: () => 'Last 8 weeks', unit: 'week' },
  { id: 'monthly', label: 'Monthly', title: () => 'Last 12 months', unit: 'month' },
  { id: 'yearly', label: 'Yearly', title: () => 'Last 5 years', unit: 'year' },
]

// The buckets a longer period is cut into, oldest first: weeks start on Sunday
export function periodBuckets(period, today = new Date()) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const count = { weekly: 8, monthly: 12, yearly: 5 }[period]
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i
    if (period === 'weekly') {
      const start = new Date(day); start.setDate(day.getDate() - day.getDay() - back * 7)
      const end = new Date(start); end.setDate(start.getDate() + 6)
      return { start, end, label: `${start.getMonth() + 1}/${start.getDate()}` }
    }
    if (period === 'monthly') {
      const start = new Date(day.getFullYear(), day.getMonth() - back, 1)
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0)
      const month = start.toLocaleDateString('en-US', { month: 'short' })
      return { start, end, label: start.getFullYear() === day.getFullYear() ? month : `${month} '${String(start.getFullYear()).slice(2)}` }
    }
    const year = day.getFullYear() - back
    return { start: new Date(year, 0, 1), end: new Date(year, 11, 31), label: String(year) }
  })
}

export const FIELD_TYPES = {
  number: 'Number',
  text: 'Text',
  date: 'Date',
  time: 'Time',
  dropdown: 'Dropdown',
  scale: 'Labeled scale',
  checkbox: 'Yes / No',
  duration: 'Duration between two times',
}

export const DEFAULT_GRAPH = { source: 'count', agg: 'sum', days: 7 }

// Hours between two "HH:MM" times, handling a span that crosses midnight (11 PM to 7 AM is 8 hours)
export function durationHours(from, to) {
  if (!from || !to) return undefined
  const [fh, fm] = from.split(':').map(Number)
  const [th, tm] = to.split(':').map(Number)
  let minutes = (th * 60 + tm) - (fh * 60 + fm)
  if (minutes < 0) minutes += 24 * 60
  return Number((minutes / 60).toFixed(2))
}

// The value a Time field starts with: 'now' means the current time, anything else is a fixed "HH:MM"
export function defaultTime(field) {
  if (field.default === 'now') return new Date().toTimeString().slice(0, 5)
  return field.default ?? ''
}

// Starting form values for a tracker (Time fields can start filled in)
export function initialValues(tracker) {
  const values = {}
  tracker.fields.forEach((field) => {
    if (field.type === 'time' && field.default) values[field.id] = defaultTime(field)
  })
  return values
}

// A duration is worked out from the two Time fields it points at, so it is never typed in
export function withDurations(tracker, values) {
  const result = { ...values }
  tracker.fields.filter(field => field.type === 'duration').forEach((field) => {
    const hours = durationHours(values[field.from], values[field.to])
    if (hours === undefined) delete result[field.id]
    else result[field.id] = hours
  })
  return result
}

export function formatFieldValue(field, value) {
  if (field.type === 'checkbox') return value ? 'Yes' : 'No'
  if (field.type === 'date') return formatInputDate(value)
  if (field.type === 'time') return formatClock(value)
  if (field.type === 'duration') return `${value} hrs`
  if (field.type === 'number') return `${value}${field.unit ? ` ${field.unit}` : ''}`
  // Dropdown and scale options are looked up by id; on a scale the id is the number itself
  const optionLabel = field.options.find(option => option.id === value)?.label ?? '(unknown)'
  if (field.type === 'dropdown') return optionLabel
  if (field.type === 'scale') return `${value} – ${optionLabel}`
  return String(value)
}

// "Glasses: 3, Source: Tap" - only fields this entry has a value for
export function describeEntry(tracker, entry) {
  return tracker.fields
    .filter(field => entry.values[field.id] !== undefined)
    .map(field => `${field.label}: ${formatFieldValue(field, entry.values[field.id])}`)
    .join(', ') || 'Logged'
}

// Per-day points for the tracker's graph, plus a summary number and a description of what is plotted
export function getGraph(tracker, entries, period = 'daily', today = new Date()) {
  const { source, agg, days } = tracker.graph ?? DEFAULT_GRAPH
  const field = tracker.fields.find(f => f.id === source)
  const average = field && field.type !== 'checkbox' && agg === 'avg'

  if (period !== 'daily') return getPeriodGraph(tracker, entries, period, today, field, average)

  const points = getLastNDays(days).map(({ dateStr, dayName }) => {
    const dayEntries = entries.filter(entry => entry.trackerId === tracker.id && entry.date === dateStr)
    const label = days === 7 ? dayName : dateStr.slice(0, -5)
    if (!field) return { label, value: dayEntries.length, n: dayEntries.length }

    // Yes/No counts as 1/0, so "total" means how many times it was Yes
    const nums = dayEntries.map(entry => entry.values[field.id]).filter(v => v !== undefined).map(Number)
    const sum = nums.reduce((total, n) => total + n, 0)
    return { label, value: Number((average && nums.length > 0 ? sum / nums.length : sum).toFixed(2)), n: nums.length }
  })

  const total = (list) => list.reduce((sum, point) => sum + point.value, 0)
  const logged = points.filter(point => point.n > 0)
  const summary = average ? (logged.length > 0 ? total(logged) / logged.length : 0) : total(points)

  let what = 'Entries per day'
  if (field) what = field.type === 'checkbox' ? `${field.label} (times Yes)` : `${average ? 'Average' : 'Total'} ${field.label}`

  // Entry counts and Yes counts are whole numbers, so the chart shouldn't show ticks like 0.25
  return { points, summary: Number(summary.toFixed(1)), what, days, whole: !field || field.type === 'checkbox', title: `Last ${days} days` }
}

// The same graph over weeks, months or years: each bar adds up (or averages) every entry in that stretch
function getPeriodGraph(tracker, entries, period, today, field, average) {
  const mine = entries.filter(entry => entry.trackerId === tracker.id).map(entry => {
    const [m, d, y] = entry.date.split('/').map(Number)
    return { entry, time: new Date(y, m - 1, d).getTime() }
  })
  const points = periodBuckets(period, today).map(({ start, end, label }) => {
    const inside = mine.filter(x => x.time >= start.getTime() && x.time <= end.getTime()).map(x => x.entry)
    if (!field) return { label, value: inside.length, n: inside.length }
    const nums = inside.map(entry => entry.values[field.id]).filter(v => v !== undefined).map(Number)
    const sum = nums.reduce((total, n) => total + n, 0)
    return { label, value: Number((average && nums.length > 0 ? sum / nums.length : sum).toFixed(2)), n: nums.length }
  })
  const unit = PERIODS.find(p => p.id === period).unit
  let what = `Entries per ${unit}`
  if (field) what = field.type === 'checkbox' ? `${field.label} (times Yes)` : `${average ? 'Average' : 'Total'} ${field.label}`
  return { points, what, days: null, whole: !field || field.type === 'checkbox', title: PERIODS.find(p => p.id === period).title() }
}

// Imported JSON can be hand-edited, so malformed tracker data is rejected instead of crashing the UI
export function isValidTracker(tracker) {
  return typeof tracker?.name === 'string'
    && tracker.id !== undefined
    && (tracker.icon === undefined || (typeof tracker.icon === 'string' && tracker.icon.length <= 16))
    && (tracker.color === undefined || /^#[0-9a-f]{6}$/i.test(tracker.color))
    && (tracker.graph === undefined || [7, 30].includes(tracker.graph.days))
    && Array.isArray(tracker.fields)
    && tracker.fields.every(f => f?.id !== undefined && typeof f.label === 'string' && f.type in FIELD_TYPES && Array.isArray(f.options))
    && tracker.fields.filter(f => f.type === 'duration').every(f => (
      ['from', 'to'].every(key => tracker.fields.some(other => other.id === f[key] && other.type === 'time'))
    ))
}

export function isValidEntry(entry) {
  return entry?.id !== undefined
    && entry.trackerId !== undefined
    && typeof entry.date === 'string'
    && typeof entry.values === 'object' && entry.values !== null
}
