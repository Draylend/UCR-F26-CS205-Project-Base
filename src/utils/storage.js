import { isValidTracker, isValidEntry } from './customTrackers'
import { isValidGoal } from './variables'

const STORAGE_KEY = 'healthTrackingData'
const FILE_HANDLE_KEY = 'healthTrackingFileHandle'

// Keep track of all types of tracked data here
export const EMPTY_DATA = {
  moodEntries: [],
  sleepEntries: [],
  exerciseEntries: [],
  nutritionEntries: [],
  weightEntries: [],
  customTrackers: [], // definitions of user-created trackers
  customEntries: [], // entries for all custom trackers, linked by trackerId
  goals: [], // daily goals set on the analytics panels
}

export function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return { ...EMPTY_DATA, ...pickTrackerData(JSON.parse(stored)) }
    }
  } catch (error) {
    console.error('Error loading from localStorage:', error)
  }
  return EMPTY_DATA
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (error) {
    console.error('Error saving to localStorage:', error)
  }
}

// Keeps only known tracker keys whose value is an array (used for stored, imported and file data)
export function pickTrackerData(obj) {
  const picked = Object.fromEntries(
    Object.keys(EMPTY_DATA)
      .filter((key) => Array.isArray(obj?.[key]))
      .map((key) => [key, obj[key]])
  )
  // Custom data is all or nothing, so a malformed file can't wipe or break the custom trackers you already have
  const customIsValid = (picked.customTrackers ?? []).every(isValidTracker) && (picked.customEntries ?? []).every(isValidEntry)
  if (!customIsValid) {
    delete picked.customTrackers
    delete picked.customEntries
  }
  if (picked.goals && !picked.goals.every(isValidGoal)) delete picked.goals
  return picked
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
