// Works out what changed between two copies of the data, so the app only has to talk to the server about the difference.
// Both copies have the shape { trackers: [], entries: [], goals: [] } and every item has a UUID `id`.

export const LISTS = ['trackers', 'entries', 'goals']

// JSON with the keys sorted, so two objects that differ only in key order compare as equal
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

export const sameItem = (a, b) => stable(a) === stable(b)

// created: not in `prev` yet. updated: in both but different. removed: ids that are gone.
// Entries and goals that disappear because their tracker was deleted are left out: the server deletes those itself.
export function diffData(prev, next) {
  const before = prev ?? { trackers: [], entries: [], goals: [] }
  const result = { created: {}, updated: {}, removed: {} }
  const removedTrackers = new Set()

  for (const list of LISTS) {
    const old = new Map((before[list] ?? []).map((item) => [item.id, item]))
    const current = new Map((next[list] ?? []).map((item) => [item.id, item]))
    result.created[list] = []
    result.updated[list] = []
    for (const item of current.values()) {
      if (!old.has(item.id)) result.created[list].push(item)
      else if (!sameItem(old.get(item.id), item)) result.updated[list].push(item)
    }
    result.removed[list] = [...old.keys()].filter((id) => !current.has(id))
  }

  result.removed.trackers.forEach((id) => removedTrackers.add(id))
  result.removed.entries = result.removed.entries.filter((id) => !removedTrackers.has(before.entries.find((e) => e.id === id)?.trackerId))
  result.removed.goals = result.removed.goals.filter((id) => !removedTrackers.has(before.goals.find((g) => g.id === id)?.tracker))
  return result
}

export function countChanges(diff) {
  return LISTS.reduce((sum, list) => sum + diff.created[list].length + diff.updated[list].length + diff.removed[list].length, 0)
}

export const hasChanges = (prev, next) => countChanges(diffData(prev, next)) > 0

// Past this many saves at once (an import, a first upload) one bulk request is used instead of one per item
export const BULK_THRESHOLD = 25
// The most entries sent in one bulk request
export const BULK_CHUNK = 400

// Sends the difference to the server through `api`. Throws the first error (and stops), so the caller can retry later:
// every step is safe to repeat.
export async function pushChanges(api, prev, next) {
  const diff = diffData(prev, next)
  const saves = LISTS.flatMap((list) => [...diff.created[list].map((item) => ({ list, item, isNew: true })), ...diff.updated[list].map((item) => ({ list, item, isNew: false }))])

  if (saves.length > BULK_THRESHOLD) {
    // Every tracker goes along, so entries for trackers that already exist still find their tracker in the payload
    const changed = (list) => [...diff.created[list], ...diff.updated[list]]
    const entries = changed('entries')
    // Big imports go in slices so no single request runs into the server's or the browser's time limit
    for (let start = 0; start === 0 || start < entries.length; start += BULK_CHUNK) {
      await api.importAll({
        trackers: next.trackers,
        entries: entries.slice(start, start + BULK_CHUNK),
        goals: start === 0 ? changed('goals') : [],
      })
    }
  } else {
    // trackers before the entries and goals that point at them
    for (const { list, item, isNew } of saves) await api.save(list, item, isNew)
  }

  // Children before parents; a missing row means it was already deleted, which is what we wanted
  for (const list of ['entries', 'goals', 'trackers']) {
    for (const id of diff.removed[list]) await api.remove(list, id)
  }
}
