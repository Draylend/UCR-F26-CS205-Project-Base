import { formatInputDate, formatClock, getLastNDays } from './helpers'

export const FIELD_TYPES = {
  number: 'Number',
  text: 'Text',
  date: 'Date',
  time: 'Time',
  dropdown: 'Dropdown',
  scale: 'Labeled scale',
  checkbox: 'Yes / No',
}

export function formatFieldValue(field, value) {
  if (field.type === 'checkbox') return value ? 'Yes' : 'No'
  if (field.type === 'date') return formatInputDate(value)
  if (field.type === 'time') return formatClock(value)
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
  const { source, agg, days } = tracker.graph
  const field = tracker.fields.find(f => f.id === source)
  const average = (field?.type === 'number' || field?.type === 'scale') && agg === 'avg'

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

// Imported JSON can be hand-edited, so malformed custom data is rejected instead of crashing the UI
export function isValidTracker(tracker) {
  return typeof tracker?.name === 'string'
    && [7, 30].includes(tracker.graph?.days)
    && Array.isArray(tracker.fields)
    && tracker.fields.every(f => f?.id !== undefined && typeof f.label === 'string' && f.type in FIELD_TYPES && Array.isArray(f.options))
}

export function isValidEntry(entry) {
  return typeof entry?.values === 'object' && entry.values !== null
}
