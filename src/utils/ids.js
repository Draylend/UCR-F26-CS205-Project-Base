// Every tracker, entry and goal gets a UUID, made in the browser so a new row can be used straight away
// and still match the database's uuid primary keys. (Field ids inside a tracker stay small numbers.)
export function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// Time an item was created, used to order things now that ids no longer count upwards
export function createdMs(item) {
  const time = Date.parse(item?.createdAt)
  return Number.isNaN(time) ? 0 : time
}

const looksLikeTimestamp = (id) => typeof id === 'number' && id > 1e11

// Data saved before UUIDs has numeric ids made from the clock. This swaps them for UUIDs, keeps every link between
// trackers, entries and goals intact, and turns the old clock-based ids into createdAt so the order stays the same.
// Data that already has UUIDs comes back unchanged.
export function upgradeIds({ trackers, entries, goals }) {
  const trackerIds = new Map()
  const trackerId = (old) => {
    if (typeof old === 'string') return old
    if (!trackerIds.has(old)) trackerIds.set(old, newId())
    return trackerIds.get(old)
  }
  // Without a clock-based id, the date (plus the position, to keep the order) is the best guess at when it was made
  const stamp = (item, position) => {
    if (item.createdAt) return item.createdAt
    if (looksLikeTimestamp(item.id)) return new Date(item.id).toISOString()
    const day = Date.parse(item.date)
    return new Date((Number.isNaN(day) ? 0 : day) + 12 * 3600 * 1000 + position).toISOString()
  }

  const upgradedTrackers = trackers.map((tracker, i) => ({
    ...tracker,
    id: trackerId(tracker.id),
    createdAt: stamp(tracker, i),
  }))
  const upgradedEntries = entries.map((entry, i) => ({
    ...entry,
    id: typeof entry.id === 'string' ? entry.id : newId(),
    trackerId: trackerId(entry.trackerId),
    createdAt: stamp(entry, i),
  }))
  const upgradedGoals = (goals ?? []).map((goal) => {
    const tracker = trackerId(goal.tracker)
    const oldPrefix = `${goal.tracker}.`
    return {
      ...goal,
      id: typeof goal.id === 'string' ? goal.id : newId(),
      tracker,
      variable: goal.variable.startsWith(oldPrefix) ? `${tracker}.${goal.variable.slice(oldPrefix.length)}` : goal.variable,
      createdAt: goal.createdAt ?? new Date().toISOString(),
    }
  })
  return { trackers: upgradedTrackers, entries: upgradedEntries, goals: upgradedGoals }
}
