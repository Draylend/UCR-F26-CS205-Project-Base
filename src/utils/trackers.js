import { formatInputDate, formatClock, getLastNDays } from './helpers'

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
export function getGraph(tracker, entries) {
  const { source, agg, days } = tracker.graph ?? DEFAULT_GRAPH
  const field = tracker.fields.find(f => f.id === source)
  const average = field && field.type !== 'checkbox' && agg === 'avg'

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
  return { points, summary: Number(summary.toFixed(1)), what, days, whole: !field || field.type === 'checkbox' }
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
