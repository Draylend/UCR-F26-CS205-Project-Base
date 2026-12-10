import { isValidTracker, isValidEntry } from './trackers'
import { isValidGoal, pruneGoals } from './variables'
import { starterTrackers } from './starters'
import { isLegacyData, migrateLegacy } from './legacy'
import { upgradeIds } from './ids'

const STORAGE_KEY = 'healthTrackingData'

// Each account keeps its own data in this browser, so two people sharing a computer never see each other's entries
const storageKey = (userId) => (userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY)
const FILE_HANDLE_KEY = 'healthTrackingFileHandle'

// All tracked data lives in these three lists. Every tracker, built in or not, is one entry of `trackers`.
export const EMPTY_DATA = {
  trackers: [], // tracker definitions: name, fields, analytics settings
  entries: [], // entries for all trackers, linked by trackerId
  goals: [], // daily goals set on the analytics panels
}

// What a brand new account starts with: the starter trackers and no entries
export const defaultData = (units = 'imperial') => ({ ...EMPTY_DATA, trackers: starterTrackers(undefined, units) })

// What this browser has stored for the account, or null when nothing is stored
export function loadStored(userId) {
  try {
    let stored = localStorage.getItem(storageKey(userId))
    // Data saved before logins existed belongs to the first account that logs in, then stops being shared
    if (!stored && userId) {
      stored = localStorage.getItem(STORAGE_KEY)
      // Moved (copied, then removed) rather than just removed: React's dev mode loads twice and the second load must still find it
      if (stored) {
        localStorage.setItem(storageKey(userId), stored)
        localStorage.removeItem(STORAGE_KEY)
      }
    }
    if (stored) {
      const picked = pickTrackerData(JSON.parse(stored))
      if (Object.keys(picked).length > 0) return mergeData(EMPTY_DATA, picked)
    }
  } catch (error) {
    console.error('Error loading from localStorage:', error)
  }
  return null
}

export const loadData = (userId) => loadStored(userId) ?? defaultData()

// The copy of the data the cloud was last known to have. Comparing it with the current data shows what is still unsaved,
// even after the browser was closed while offline.
const snapshotKey = (userId) => `healthTrackingSynced:${userId}`

export function loadSnapshot(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(snapshotKey(userId)))
    return stored && ['trackers', 'entries', 'goals'].every((key) => Array.isArray(stored[key])) ? stored : null
  } catch {
    return null
  }
}

export function saveSnapshot(data, userId) {
  try {
    localStorage.setItem(snapshotKey(userId), JSON.stringify(data))
  } catch (error) {
    console.error('Error saving sync snapshot:', error)
  }
}

// Removes this browser's copy of the account's data (used at log out once everything is safely in the cloud)
export function clearLocalCopy(userId) {
  try {
    localStorage.removeItem(storageKey(userId))
    localStorage.removeItem(snapshotKey(userId))
  } catch (error) {
    console.error('Error clearing local copy:', error)
  }
}

export function saveData(data, userId) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(data))
  } catch (error) {
    console.error('Error saving to localStorage:', error)
  }
}

// Validates stored, imported and file data. Files in the old per-tracker format are converted first.
// Trackers and entries are all or nothing, so a malformed file can't wipe or break what you already have.
export function pickTrackerData(raw) {
  const obj = isLegacyData(raw) ? migrateLegacy(raw) : raw
  const picked = {}

  const { trackers, entries } = obj ?? {}
  const trackersOk = Array.isArray(trackers) && Array.isArray(entries)
    && trackers.every(isValidTracker)
    && new Set(trackers.map((tracker) => tracker.id)).size === trackers.length
    && entries.every((entry) => isValidEntry(entry) && trackers.some((tracker) => tracker.id === entry.trackerId))
  const goalsOk = Array.isArray(obj?.goals) && obj.goals.every(isValidGoal)
  if (trackersOk) {
    // Older data has numeric ids; this turns them into UUIDs (and leaves UUID data alone)
    Object.assign(picked, upgradeIds({ trackers, entries, goals: goalsOk ? obj.goals : [] }))
    if (!goalsOk) delete picked.goals
  } else if (goalsOk) {
    picked.goals = obj.goals
  }
  return picked
}

// Applies validated data over the current data and drops goals whose tracker or field is gone
export function mergeData(base, picked) {
  const merged = { ...base, ...picked }
  return { ...merged, goals: pruneGoals(merged.trackers, merged.goals) }
}

export function saveFileHandleInfo(fileHandle) {
  const info = { name: fileHandle.name, kind: fileHandle.kind }
  localStorage.setItem(FILE_HANDLE_KEY, JSON.stringify(info))
}

export function getFileHandleInfo() {
  try {
    const stored = localStorage.getItem(FILE_HANDLE_KEY)
    return stored ? JSON.parse(stored) : null
  } catch (error) {
    return null
  }
}
