import { mean } from './stats'
import { formatClock, byCreatedAsc } from './helpers'
import { formatFieldValue } from './trackers'

export const SECTIONS = [
  { id: 'trends', label: 'Trends', hint: 'Daily, weekly, monthly, yearly and custom date ranges' },
  { id: 'goals', label: 'Goals & streaks', hint: 'Daily goals and logging streaks' },
  { id: 'heatmap', label: 'Heatmap', hint: 'Calendar grid for a labeled scale' },
  { id: 'correlation', label: 'Correlation', hint: 'Compare with any other tracker' },
  { id: 'prediction', label: 'Prediction', hint: 'Forecast the next value' },
]

// A variable is one number per day taken from one field of one tracker.
// A field's "daily" setting says how several entries on one day become that number.
const isNumeric = (field) => ['number', 'scale', 'checkbox', 'duration'].includes(field.type)

// Fields without the setting add up, or average for scales
export const fieldDaily = (field) => field.daily ?? (field.type === 'scale' ? 'avg' : 'sum')

// Which analytics a tracker shows; trackers without the setting show them all
export const analyticsOf = (tracker) => ({ trends: true, correlation: true, goals: true, heatmap: true, prediction: true, ...tracker.analytics })

export const variableKey = (trackerId, fieldId) => `${trackerId}.${fieldId}`

const toScale = (labels) => {
  const numbers = Object.keys(labels).map(Number)
  return { min: Math.min(...numbers), max: Math.max(...numbers), labels }
}

// What names one entry in the Today view: its time if the tracker has one, else its first text or dropdown value
function entryLabeler(tracker) {
  const timeField = tracker.fields.find((field) => field.type === 'time')
  const nameField = tracker.fields.find((field) => field.type === 'text' || field.type === 'dropdown')
  return (entry) => {
    if (timeField && entry.values[timeField.id]) return formatClock(entry.values[timeField.id])
    if (nameField && entry.values[nameField.id] !== undefined) return formatFieldValue(nameField, entry.values[nameField.id])
    return undefined
  }
}

// The individual entries of each day, oldest first, for the Today view of the trends chart
function entriesByDay(entries, valueOf, labelOf) {
  const byDay = new Map()
  ;[...entries].sort(byCreatedAsc).forEach((entry) => {
    const value = valueOf(entry)
    if (value === undefined) return
    const list = byDay.get(entry.date) ?? []
    list.push({ value, label: labelOf?.(entry) || `Entry ${list.length + 1}` })
    byDay.set(entry.date, list)
  })
  return byDay
}

function dailyValues(entries, valueOf, how) {
  const byDay = new Map()
  ;[...entries].sort(byCreatedAsc).forEach((entry) => {
    const value = valueOf(entry)
    if (value !== undefined) byDay.set(entry.date, [...(byDay.get(entry.date) ?? []), value])
  })
  return new Map([...byDay].map(([date, values]) => [
    date,
    how === 'avg' ? mean(values) : how === 'last' ? values.at(-1) : values.reduce((sum, value) => sum + value, 0),
  ]))
}

export function trackerVariables(tracker, entries) {
  const mine = entries.filter((entry) => entry.trackerId === tracker.id)
  const labelOf = entryLabeler(tracker)
  const fieldValue = (field) => (entry) => (entry.values[field.id] === undefined ? undefined : Number(entry.values[field.id]))

  const fieldVariables = tracker.fields.filter(isNumeric).map((field) => ({
    key: variableKey(tracker.id, field.id),
    tracker: tracker.id,
    color: tracker.color,
    group: tracker.name,
    label: field.label === tracker.name ? tracker.name : `${tracker.name}: ${field.label}`,
    unit: field.type === 'duration' ? 'hrs' : field.unit,
    values: dailyValues(mine, fieldValue(field), fieldDaily(field)),
    perEntry: entriesByDay(mine, fieldValue(field), labelOf),
    allowNegative: field.type === 'number' && Boolean(field.allowNegative),
    scale: field.type === 'scale' ? toScale(Object.fromEntries(field.options.map((option) => [option.id, option.label]))) : undefined,
  }))

  const count = {
    key: variableKey(tracker.id, 'count'),
    tracker: tracker.id,
    color: tracker.color,
    group: tracker.name,
    label: `${tracker.name}: Entries per day`,
    values: dailyValues(mine, () => 1, 'sum'),
    perEntry: entriesByDay(mine, () => 1, labelOf),
  }
  return [...fieldVariables, count]
}

export const buildVariables = (data) => data.trackers.flatMap((tracker) => trackerVariables(tracker, data.entries))

// Every entry on a tracker's page, used for logging streaks
export const pageEntries = (data, trackerId) => data.entries.filter((entry) => entry.trackerId === trackerId)

// Imported JSON can be hand-edited, so malformed goals are rejected instead of breaking the page
export function isValidGoal(goal) {
  return goal?.tracker !== undefined
    && typeof goal.variable === 'string'
    && ['atLeast', 'atMost'].includes(goal.comparator)
    && Number.isFinite(goal.target)
}

// A goal on a tracker or field that no longer exists must go, or it could attach to a new one that reuses the id
export function pruneGoals(trackers, goals) {
  const valid = new Set(trackers.flatMap((tracker) => trackerVariables(tracker, []).map((variable) => variable.key)))
  return goals.filter((goal) => valid.has(goal.variable) && goal.variable.startsWith(`${goal.tracker}.`))
}
