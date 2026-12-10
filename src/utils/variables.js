import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from './labels'
import { mean } from './stats'

export const SECTIONS = [
  { id: 'trends', label: 'Trends', hint: 'Monthly, yearly and custom date ranges' },
  { id: 'goals', label: 'Goals & streaks', hint: 'Daily goals and logging streaks' },
  { id: 'heatmap', label: 'Heatmap', hint: 'Calendar grid for a labeled scale' },
  { id: 'correlation', label: 'Correlation', hint: 'Compare with any other tracker' },
  { id: 'prediction', label: 'Prediction', hint: 'Forecast the next value' },
]

const GROUPS = { mood: 'Mood', sleep: 'Sleep', exercise: 'Exercise', nutrition: 'Nutrition' }
const PAGE_SOURCES = { mood: ['moodEntries'], sleep: ['sleepEntries'], exercise: ['exerciseEntries', 'weightEntries'], nutrition: ['nutritionEntries'] }

// A variable is one number per day. "how" says how several entries on one day become that number.
// Weight lives on the Exercise page, so its tracker is 'exercise'.
const BUILT_IN = [
  { key: 'mood', tracker: 'mood', label: 'Mood', source: 'moodEntries', value: (e) => e.mood, entryLabel: (e) => e.time, how: 'avg', labels: MOOD_LABELS },
  { key: 'sleep.hours', tracker: 'sleep', label: 'Hours slept', unit: 'hrs', source: 'sleepEntries', value: (e) => e.hours, how: 'sum' },
  { key: 'sleep.quality', tracker: 'sleep', label: 'Sleep quality', source: 'sleepEntries', value: (e) => e.quality, how: 'avg', labels: SLEEP_QUALITY_LABELS },
  { key: 'exercise.minutes', tracker: 'exercise', label: 'Workout minutes', unit: 'min', source: 'exerciseEntries', value: (e) => e.duration, entryLabel: (e) => e.type, how: 'sum' },
  { key: 'exercise.calories', tracker: 'exercise', label: 'Calories burned', unit: 'kcal', source: 'exerciseEntries', value: (e) => e.calories, entryLabel: (e) => e.type, how: 'sum' },
  { key: 'weight', tracker: 'exercise', label: 'Weight', unit: 'lbs', source: 'weightEntries', value: (e) => e.weight, how: 'last' },
  { key: 'nutrition.calories', tracker: 'nutrition', label: 'Calories eaten', unit: 'kcal', source: 'nutritionEntries', value: (e) => e.calories, entryLabel: (e) => e.meal, how: 'sum' },
]

const isNumeric = (field) => ['number', 'scale', 'checkbox'].includes(field.type)

// Fields saved before this option existed fall back to adding up, or averaging for scales
export const fieldDaily = (field) => field.daily ?? (field.type === 'scale' ? 'avg' : 'sum')

// Which analytics a custom tracker shows; trackers saved before this option existed show them all
export const analyticsOf = (tracker) => ({ trends: true, correlation: true, goals: true, heatmap: true, prediction: true, ...tracker.analytics })

const toScale = (labels) => {
  const numbers = Object.keys(labels).map(Number)
  return { min: Math.min(...numbers), max: Math.max(...numbers), labels }
}

// The individual entries of each day, oldest first, for the Today view of the trends chart
function entriesByDay(entries, valueOf, labelOf) {
  const byDay = new Map()
  ;[...entries].sort((a, b) => a.id - b.id).forEach((entry) => {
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
  entries.forEach((entry) => {
    const value = valueOf(entry)
    if (value !== undefined) byDay.set(entry.date, [...(byDay.get(entry.date) ?? []), value])
  })
  return new Map([...byDay].map(([date, values]) => [
    date,
    how === 'avg' ? mean(values) : how === 'last' ? values.at(-1) : values.reduce((sum, value) => sum + value, 0),
  ]))
}

export function customVariables(tracker, entries) {
  const base = `custom-${tracker.id}`
  const mine = entries.filter((entry) => entry.trackerId === tracker.id)

  const fieldValue = (field) => (e) => (e.values[field.id] === undefined ? undefined : Number(e.values[field.id]))
  const fieldVariables = tracker.fields.filter(isNumeric).map((field) => ({
    key: `${base}.${field.id}`,
    tracker: base,
    group: tracker.name,
    label: `${tracker.name}: ${field.label}`,
    values: dailyValues(mine, fieldValue(field), fieldDaily(field)),
    perEntry: entriesByDay(mine, fieldValue(field)),
    allowNegative: field.type === 'number',
    scale: field.type === 'scale' ? toScale(Object.fromEntries(field.options.map((option) => [option.id, option.label]))) : undefined,
  }))

  const count = {
    key: `${base}.count`,
    tracker: base,
    group: tracker.name,
    label: `${tracker.name}: Entries per day`,
    values: dailyValues(mine, () => 1, 'sum'),
    perEntry: entriesByDay(mine, () => 1),
  }
  return [...fieldVariables, count]
}

export function buildVariables(data) {
  const builtIn = BUILT_IN.map(({ source, value, how, labels, entryLabel, ...variable }) => ({
    ...variable,
    group: GROUPS[variable.tracker],
    values: dailyValues(data[source], value, how),
    perEntry: entriesByDay(data[source], value, entryLabel),
    scale: labels && toScale(labels),
  }))
  return [...builtIn, ...data.customTrackers.flatMap((tracker) => customVariables(tracker, data.customEntries))]
}

// Every entry on a tracker's page, used for logging streaks
export function pageEntries(data, trackerKey) {
  if (trackerKey.startsWith('custom-')) return data.customEntries.filter((entry) => `custom-${entry.trackerId}` === trackerKey)
  return PAGE_SOURCES[trackerKey].flatMap((key) => data[key])
}

// Imported JSON can be hand-edited, so malformed goals are rejected instead of breaking the page
export function isValidGoal(goal) {
  return typeof goal?.tracker === 'string'
    && typeof goal.variable === 'string'
    && ['atLeast', 'atMost'].includes(goal.comparator)
    && Number.isFinite(goal.target)
}
