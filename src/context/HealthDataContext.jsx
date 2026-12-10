import { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react'
import { EMPTY_DATA, loadData, saveData, pickTrackerData, saveFileHandleInfo, getFileHandleInfo } from '../utils/storage'
import { createFile, openFile, writeFile, readFile } from '../utils/fileOperations'
import { buildVariables, customVariables } from '../utils/variables'

const HealthDataContext = createContext()

export function HealthDataProvider({ children }) {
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
      const loaded = loadData()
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
            const ids = Object.values(loaded).flat().map(e => e.id)
            const storageDate = ids.length > 0 ? new Date(Math.max(...ids)) : null
            
            if (!storageDate || (fileDate && fileDate > storageDate)) {
              setData({ ...loaded, ...fileData })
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
      saveData(data)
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
        setData(d => ({ ...d, ...fileData }))
        return true
      }
    }
    return false
  }

  // `key` is a tracker key from EMPTY_DATA, e.g. 'moodEntries'
  const addEntry = (key, entry) => {
    setData(d => ({ ...d, [key]: [...d[key], entry] }))
  }

  const deleteEntry = (key, id) => {
    setData(d => ({ ...d, [key]: d[key].filter(entry => entry.id !== id) }))
  }

  const updateEntry = (key, id, entry) => {
    setData(d => ({ ...d, [key]: d[key].map(item => (item.id === id ? entry : item)) }))
  }

  // Adds a new custom tracker or replaces an existing one
  const saveCustomTracker = (tracker) => {
    setData(d => {
      const exists = d.customTrackers.some(t => t.id === tracker.id)
      const validVariables = customVariables(tracker, []).map(variable => variable.key)
      return {
        ...d,
        customTrackers: exists ? d.customTrackers.map(t => (t.id === tracker.id ? tracker : t)) : [...d.customTrackers, tracker],
        // A goal on a removed field must go, or it would attach to a new field that reuses the id
        goals: d.goals.filter(goal => goal.tracker !== `custom-${tracker.id}` || validVariables.includes(goal.variable)),
      }
    })
  }

  // Removes a custom tracker's definition together with all of its entries and goals
  const deleteCustomTracker = (id) => {
    setData(d => ({
      ...d,
      customTrackers: d.customTrackers.filter(tracker => tracker.id !== id),
      customEntries: d.customEntries.filter(entry => entry.trackerId !== id),
      goals: d.goals.filter(goal => goal.tracker !== `custom-${id}`),
    }))
  }

  const clearData = () => {
    setData(EMPTY_DATA)
  }

  const exportData = () => {
    return JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)
  }

  // Only tracker keys present in the JSON are replaced, so older files keep your other data
  const importData = (jsonString) => {
    try {
      const imported = pickTrackerData(JSON.parse(jsonString))
      if (Object.keys(imported).length === 0) return false
      setData(d => ({ ...d, ...imported }))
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
        saveCustomTracker,
        deleteCustomTracker,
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
