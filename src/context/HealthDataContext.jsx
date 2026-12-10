import { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react'
import { EMPTY_DATA, defaultData, loadData, saveData, pickTrackerData, mergeData, saveFileHandleInfo, getFileHandleInfo } from '../utils/storage'
import { createFile, openFile, writeFile, readFile } from '../utils/fileOperations'
import { buildVariables, pruneGoals } from '../utils/variables'
import { STARTERS, createStarter } from '../utils/starters'
import { newId, createdMs } from '../utils/ids'

const HealthDataContext = createContext()

export function HealthDataProvider({ children, userId }) {
  const [data, setData] = useState(EMPTY_DATA)
  const [isLoaded, setIsLoaded] = useState(false)
  const [fileHandle, setFileHandle] = useState(null)
  const [fileStatus, setFileStatus] = useState('none') // 'none', 'saving', 'saved', 'error'
  const fileHandleRef = useRef(null)
  const variables = useMemo(() => buildVariables(data), [data])

  // Load data on startup
  useEffect(() => {
    async function initialize() {
      // Load from localStorage first
      const loaded = loadData(userId)
      setData(loaded)
      setIsLoaded(true)
      
      // Try to set up file auto-save
      const handleInfo = getFileHandleInfo()
      if (handleInfo && 'showOpenFilePicker' in window) {
        const handle = await openFile()
        if (handle) {
          fileHandleRef.current = handle
          setFileHandle(handle)
          
          // Load data from file if it's newer
          const file = await readFile(handle)
          const fileData = pickTrackerData(file)
          if (Object.keys(fileData).length > 0) {
            const fileDate = file.lastSaved ? new Date(file.lastSaved) : null
            const times = Object.values(loaded).flat().map(createdMs).filter(Boolean)
            const storageDate = times.length > 0 ? new Date(Math.max(...times)) : null
            
            if (!storageDate || (fileDate && fileDate > storageDate)) {
              setData(mergeData(loaded, fileData))
            }
          }
        }
      } else {
        // Auto-setup file on first use
        const handle = await createFile()
        if (handle) {
          fileHandleRef.current = handle
          setFileHandle(handle)
          saveFileHandleInfo(handle)
          await writeFile(handle, {
            ...loaded,
            lastSaved: new Date().toISOString()
          })
        }
      }
    }
    
    initialize()
  }, [])

  // Auto-save to localStorage and file when data changes
  useEffect(() => {
    if (isLoaded) {
      saveData(data, userId)
      saveToFile()
    }
  }, [data, isLoaded])

  async function saveToFile() {
    const handle = fileHandleRef.current
    if (!handle) return

    setFileStatus('saving')
    const success = await writeFile(handle, {
      ...data,
      lastSaved: new Date().toISOString()
    })
    
    if (success) {
      setFileStatus('saved')
      setTimeout(() => setFileStatus('none'), 2000)
    } else {
      setFileStatus('error')
      setTimeout(() => setFileStatus('none'), 3000)
    }
  }

  async function setupFileHandle() {
    const handle = await createFile()
    if (handle) {
      fileHandleRef.current = handle
      setFileHandle(handle)
      saveFileHandleInfo(handle)
      await saveToFile()
      return true
    }
    return false
  }

  async function loadFromFile() {
    const handle = await openFile()
    if (handle) {
      fileHandleRef.current = handle
      setFileHandle(handle)
      saveFileHandleInfo(handle)
      
      const fileData = pickTrackerData(await readFile(handle))
      if (Object.keys(fileData).length > 0) {
        setData(d => mergeData(d, fileData))
        return true
      }
    }
    return false
  }

  // `key` is one of the lists in EMPTY_DATA: 'trackers', 'entries' or 'goals'
  const addEntry = (key, entry) => {
    setData(d => ({ ...d, [key]: [...d[key], entry] }))
  }

  const deleteEntry = (key, id) => {
    setData(d => ({ ...d, [key]: d[key].filter(entry => entry.id !== id) }))
  }

  const updateEntry = (key, id, entry) => {
    setData(d => ({ ...d, [key]: d[key].map(item => (item.id === id ? entry : item)) }))
  }

  // Saves a logged entry. A tracker set to once per day replaces that day's earlier entry instead of adding another.
  const addTrackerEntry = (entry) => {
    setData(d => {
      const tracker = d.trackers.find(t => t.id === entry.trackerId)
      const kept = tracker?.oncePerDay
        ? d.entries.filter(e => !(e.trackerId === entry.trackerId && e.date === entry.date))
        : d.entries
      return { ...d, entries: [...kept, entry] }
    })
  }

  // Adds a new tracker or replaces an existing one
  const saveTracker = (tracker) => {
    setData(d => {
      const exists = d.trackers.some(t => t.id === tracker.id)
      const trackers = exists ? d.trackers.map(t => (t.id === tracker.id ? tracker : t)) : [...d.trackers, tracker]
      return { ...d, trackers, goals: pruneGoals(trackers, d.goals) }
    })
  }

  // Removes a tracker's definition together with all of its entries and goals
  const deleteTracker = (id) => {
    setData(d => ({
      ...d,
      trackers: d.trackers.filter(tracker => tracker.id !== id),
      entries: d.entries.filter(entry => entry.trackerId !== id),
      goals: d.goals.filter(goal => goal.tracker !== id),
    }))
  }

  // Brings back starter trackers (Mood, Sleep, ...) that were deleted
  const restoreStarters = (keys) => {
    setData(d => {
      const missing = keys.filter(key => key in STARTERS && !d.trackers.some(t => t.starter === key))
      return { ...d, trackers: [...d.trackers, ...missing.map((key) => createStarter(key, newId()))] }
    })
  }

  // Back to a fresh account: the starter trackers and nothing logged
  const clearData = () => {
    setData(defaultData())
  }

  const exportData = () => {
    return JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)
  }

  // Only tracker keys present in the JSON are replaced, so older files keep your other data
  const importData = (jsonString) => {
    try {
      const imported = pickTrackerData(JSON.parse(jsonString))
      if (Object.keys(imported).length === 0) return false
      setData(d => mergeData(d, imported))
      return true
    } catch (error) {
      console.error('Error importing data:', error)
      return false
    }
  }

  return (
    <HealthDataContext.Provider
      value={{
        data,
        variables,
        addEntry,
        deleteEntry,
        updateEntry,
        addTrackerEntry,
        saveTracker,
        deleteTracker,
        restoreStarters,
        clearData,
        exportData,
        importData,
        setupFileHandle,
        loadFromFile,
        fileHandle,
        fileStatus,
      }}
    >
      {children}
    </HealthDataContext.Provider>
  )
}

export function useHealthData() {
  const context = useContext(HealthDataContext)
  if (!context) {
    throw new Error('useHealthData must be used within HealthDataProvider')
  }
  return context
}
