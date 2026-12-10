import { createStarter, STARTER_KEYS } from './starters'
import { isValidTracker, isValidEntry } from './trackers'
import { variableKey } from './variables'

// Before trackers were unified, each built-in tracker had its own list of differently shaped entries.
// This turns a file or browser storage written in that old format into the current { trackers, entries, goals } shape.
const LEGACY_KEYS = ['moodEntries', 'sleepEntries', 'exerciseEntries', 'nutritionEntries', 'weightEntries', 'customTrackers', 'customEntries']

export const isLegacyData = (obj) =>
  obj !== null && typeof obj === 'object' && !Array.isArray(obj.trackers) && LEGACY_KEYS.some((key) => Array.isArray(obj[key]))

// "7:00 AM" or "07:00" -> "07:00"
function to24(time) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(time ?? '').trim())
  if (!match) return undefined
  let hours = Number(match[1])
  if (match[3]) hours = (hours % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0)
  return `${String(hours).padStart(2, '0')}:${match[2]}`
}

const defined = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null))

export function migrateLegacy(obj, now = Date.now()) {
  const starters = Object.fromEntries(STARTER_KEYS.map((key, i) => [key, createStarter(key, now + i)]))
  const seen = new Set()
  const uniqueId = (id) => {
    let next = Number.isFinite(Number(id)) ? Number(id) : now
    while (seen.has(next)) next += 1
    seen.add(next)
    return next
  }
  const list = (key) => (Array.isArray(obj[key]) ? obj[key] : [])
  const entries = []
  const add = (trackerKey, entry, values) => entries.push({
    id: uniqueId(entry.id),
    trackerId: starters[trackerKey].id,
    date: entry.date,
    values: defined(values),
    note: entry.note ?? '',
  })

  list('moodEntries').forEach((e) => add('mood', e, { 1: e.mood, 2: to24(e.time) }))
  list('sleepEntries').forEach((e) => add('sleep', e, { 1: e.bedtime, 2: e.wakeTime, 3: e.hours, 4: e.quality }))
  list('nutritionEntries').forEach((e) => add('nutrition', e, { 1: e.meal, 2: to24(e.time), 3: e.calories }))
  list('weightEntries').forEach((e) => add('weight', e, { 1: e.weight }))
  list('exerciseEntries').forEach((e) => {
    // Workout type used to be free text; it is a dropdown now, so unfamiliar types become new options
    const typeField = starters.exercise.fields[0]
    const name = String(e.type ?? '').trim()
    let option = typeField.options.find((o) => o.label.toLowerCase() === name.toLowerCase())
    if (!option && name) {
      option = { id: Math.max(0, ...typeField.options.map((o) => o.id)) + 1, label: name }
      typeField.options.push(option)
    }
    add('exercise', e, { 1: option?.id, 2: e.duration, 3: e.calories })
  })

  // Custom trackers already have the new shape. Their number fields could be negative before, so they keep allowing it.
  const customOk = list('customTrackers').every(isValidTracker) && list('customEntries').every(isValidEntry)
  const customs = (customOk ? list('customTrackers') : []).map((tracker) => ({
    ...tracker,
    fields: tracker.fields.map((field) => (field.type === 'number' ? { allowNegative: true, ...field } : field)),
  }))
  const customIds = new Set(customs.map((tracker) => tracker.id))
  if (customOk) list('customEntries').filter((e) => customIds.has(e.trackerId)).forEach((e) => entries.push({ ...e, id: uniqueId(e.id) }))

  // Goals pointed at built-in variable names such as 'sleep.hours'; they now point at a tracker's field
  const goalKeys = {
    mood: ['mood', 1], 'sleep.hours': ['sleep', 3], 'sleep.quality': ['sleep', 4],
    'exercise.minutes': ['exercise', 2], 'exercise.calories': ['exercise', 3],
    weight: ['weight', 1], 'nutrition.calories': ['nutrition', 3],
  }
  const goals = list('goals').flatMap((goal) => {
    const builtIn = goalKeys[goal?.variable]
    if (builtIn) {
      const id = starters[builtIn[0]].id
      return [{ ...goal, tracker: id, variable: variableKey(id, builtIn[1]) }]
    }
    const custom = /^custom-(\d+)\.(\w+)$/.exec(goal?.variable ?? '')
    return custom && customIds.has(Number(custom[1]))
      ? [{ ...goal, tracker: Number(custom[1]), variable: `${custom[1]}.${custom[2]}` }]
      : []
  })

  return { trackers: [...Object.values(starters), ...customs], entries, goals }
}
