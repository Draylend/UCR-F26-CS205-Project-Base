import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from './labels'
import { newId } from './ids'
import { defaultUnit } from './units'

const options = (labels) => Object.entries(labels).map(([id, label]) => ({ id: Number(id), label }))
const listOptions = (names) => names.map((label, i) => ({ id: i + 1, label }))
const ALL_ANALYTICS = { trends: true, goals: true, heatmap: true, correlation: true, prediction: true }

// The trackers every new account starts with. They are ordinary trackers: the person can edit or delete them.
// "starter" only remembers which one it was, so a deleted one can be restored and old data can be converted.
export const STARTERS = {
  mood: {
    name: 'Mood',
    icon: '😊',
    color: '#f59e0b',
    description: "Select how you're feeling and save it.",
    fields: [
      { id: 1, label: 'Mood', type: 'scale', required: true, options: options(MOOD_LABELS), daily: 'avg' },
      { id: 2, label: 'Time', type: 'time', required: true, options: [], default: 'now' },
    ],
    graph: { source: 1, agg: 'avg', days: 7 },
  },
  sleep: {
    name: 'Sleep',
    icon: '😴',
    color: '#6366f1',
    description: 'Log when you fell asleep and woke up, then rate how well you slept.',
    dateLabel: 'Woke up on',
    fields: [
      { id: 1, label: 'Fell asleep', type: 'time', required: true, options: [], default: '23:00' },
      { id: 2, label: 'Woke up', type: 'time', required: true, options: [], default: '07:00' },
      { id: 3, label: 'Hours slept', type: 'duration', required: false, options: [], from: 1, to: 2, daily: 'sum' },
      { id: 4, label: 'Quality', type: 'scale', required: true, options: options(SLEEP_QUALITY_LABELS), daily: 'avg' },
    ],
    graph: { source: 3, agg: 'sum', days: 7 },
  },
  exercise: {
    name: 'Exercise',
    icon: '🏃',
    color: '#22c55e',
    description: 'Log a workout with its type, duration, and calories burned.',
    fields: [
      { id: 1, label: 'Workout type', type: 'dropdown', required: true, options: listOptions(['Running', 'Walking', 'Cycling', 'Swimming', 'Strength training', 'Yoga', 'HIIT']) },
      { id: 2, label: 'Duration', type: 'number', kind: 'duration', unit: 'min', required: true, options: [], daily: 'sum' },
      { id: 3, label: 'Calories burned', type: 'number', kind: 'energy', unit: 'kcal', required: true, options: [], daily: 'sum' },
    ],
    graph: { source: 3, agg: 'sum', days: 7 },
  },
  nutrition: {
    name: 'Nutrition',
    icon: '🍎',
    color: '#ef4444',
    description: 'Log what you ate, when you ate it, and its calories.',
    fields: [
      { id: 1, label: 'Meal', type: 'text', required: true, options: [] },
      { id: 2, label: 'Time', type: 'time', required: true, options: [], default: 'now' },
      { id: 3, label: 'Calories', type: 'number', kind: 'energy', unit: 'kcal', required: true, options: [], daily: 'sum' },
    ],
    graph: { source: 3, agg: 'sum', days: 7 },
  },
  weight: {
    name: 'Weight',
    icon: '⚖️',
    color: '#14b8a6',
    description: "Log your weigh-in. Logging again on the same day replaces the earlier weigh-in.",
    oncePerDay: true,
    fields: [
      { id: 1, label: 'Weight', type: 'number', kind: 'weight', unit: 'lbs', required: true, options: [], daily: 'last' },
    ],
    graph: { source: 1, agg: 'avg', days: 30 },
  },
}

export const STARTER_KEYS = Object.keys(STARTERS)

// `units` is the person's preferred system; it decides whether weight starts in lbs or kg
export function createStarter(key, id, units = 'imperial') {
  const { fields, graph, ...rest } = STARTERS[key]
  const unitFor = (field) => (field.kind && field.kind !== 'energy' && field.kind !== 'duration' ? defaultUnit(field.kind, units) : field.unit)
  return {
    id,
    createdAt: new Date().toISOString(),
    starter: key,
    ...rest,
    fields: fields.map(field => ({ ...field, ...(field.unit ? { unit: unitFor(field) } : {}), options: field.options.map(option => ({ ...option })) })),
    graph: { ...graph },
    analytics: { ...ALL_ANALYTICS },
  }
}

export function starterTrackers(keys = STARTER_KEYS, units = 'imperial') {
  return keys.map((key) => createStarter(key, newId(), units))
}
