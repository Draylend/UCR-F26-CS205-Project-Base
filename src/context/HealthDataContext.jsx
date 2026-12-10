import { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react'
import { EMPTY_DATA, defaultData, loadStored, saveData, loadSnapshot, saveSnapshot, clearLocalCopy, pickTrackerData, mergeData, saveFileHandleInfo, getFileHandleInfo } from '../utils/storage'
import { api } from '../lib/api'
import { hasChanges, pushChanges } from '../utils/sync'
import { createFile, openFile, writeFile, readFile } from '../utils/fileOperations'
import { buildVariables, pruneGoals } from '../utils/variables'
import { STARTERS, createStarter } from '../utils/starters'
import { newId, createdMs } from '../utils/ids'
import { convertFieldData } from '../utils/units'
import { useAuth } from './AuthContext'

const HealthDataContext = createContext()

export function HealthDataProvider({ children, userId }) {
  const units = useAuth().user?.user_metadata?.units ?? 'imperial' // new starter trackers use this system
  const [data, setData] = useState(EMPTY_DATA)
  const [isLoaded, setIsLoaded] = useState(false)
  const [fileHandle, setFileHandle] = useState(null)
  const [fileStatus, setFileStatus] = useState('none') // 'none', 'saving', 'saved', 'error'
  // Cloud sync. status: 'loading', 'synced', 'saving', 'offline' (server unreachable), 'error' (server refused something) or 'local' (not uploaded yet)
  const [sync, setSync] = useState({ status: 'loading', message: '' })
  const [migration, setMigration] = useState(null) // counts of data that only exists in this browser, until it is uploaded or skipped
  const fileHandleRef = useRef(null)
  const dataRef = useRef(EMPTY_DATA) // the latest data
  const syncedRef = useRef(null) // what the cloud is known to have; null until the first successful load
  const pushingRef = useRef(false)
  const variables = useMemo(() => buildVariables(data), [data])

  const failure = (error) => (error.status === 0
    ? { status: 'offline', message: 'Cannot reach the server. Your changes are saved on this device and will upload when it is back.' }
    : { status: 'error', message: error.message })

  // Sends whatever differs between the cloud's copy and the current data, repeating until they match
  async function flush() {
    if (pushingRef.current || !syncedRef.current) return
    pushingRef.current = true
    try {
      while (hasChanges(syncedRef.current, dataRef.current)) {
        const target = dataRef.current
        setSync({ status: 'saving', message: '' })
        try {
          await pushChanges(api, syncedRef.current, target)
        } catch (error) {
          setSync(failure(error))
          return
        }
        syncedRef.current = target
        saveSnapshot(target, userId)
      }
      setSync({ status: 'synced', message: '' })
    } finally {
      pushingRef.current = false
    }
  }

  // Gets the starting data: the cloud's copy, or this browser's if the cloud has none yet. Returns the data to show.
  async function connect(isCancelled = () => false) {
    setSync({ status: 'loading', message: '' })
    const local = loadStored(userId)
    const snapshot = loadSnapshot(userId)
    try {
      let server = await api.loadAll()
      if (isCancelled()) return null

      // Changes made while offline last time are sent first, so they are not overwritten by the cloud's copy
      if (snapshot && local && hasChanges(snapshot, local)) {
        await pushChanges(api, snapshot, local)
        server = await api.loadAll()
        if (isCancelled()) return null
      }

      const serverHasData = server.trackers.length + server.entries.length + server.goals.length > 0
      if (serverHasData) {
        syncedRef.current = server
        saveSnapshot(server, userId)
        setSync({ status: 'synced', message: '' })
        return mergeData(EMPTY_DATA, server)
      }
      if (local && !snapshot) {
        // Data from before the cloud existed: wait for the person to choose
        setMigration({ trackers: local.trackers.length, entries: local.entries.length, goals: local.goals.length })
        setSync({ status: 'local', message: '' })
        return local
      }
      // A new account: the starter trackers are created in the cloud right away
      syncedRef.current = EMPTY_DATA
      return defaultData(units)
    } catch (error) {
      if (isCancelled()) return null
      setSync(failure(error))
      return local ?? defaultData(units) // work from this browser's copy until the server is back
    }
  }

  // Moves what is only in this browser up to the account
  function uploadLocal() {
    setMigration(null)
    syncedRef.current = EMPTY_DATA
    flush()
  }

  function skipUpload() {
    setMigration(null)
  }

  // Try again after a failure (also runs by itself when the browser comes back online)
  async function retrySync() {
    if (sync.status === 'local') return uploadLocal()
    if (syncedRef.current) return flush()
    const loaded = await connect()
    if (loaded) {
      setData(loaded)
      dataRef.current = loaded
    }
  }

  useEffect(() => {
    const online = () => { if (['offline', 'error'].includes(sync.status)) retrySync() }
    window.addEventListener('online', online)
    return () => window.removeEventListener('online', online)
  })

  // Load data on startup
  useEffect(() => {
    let cancelled = false
    async function initialize() {
      const loaded = await connect(() => cancelled)
      if (cancelled || !loaded) return
      dataRef.current = loaded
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
    return () => { cancelled = true }
  }, [])

  // Auto-save to localStorage (the offline copy), the file and the cloud when data changes
  useEffect(() => {
    if (isLoaded) {
      dataRef.current = data
      saveData(data, userId)
      saveToFile()
      flush()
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
      return { ...d, trackers: [...d.trackers, ...missing.map((key) => createStarter(key, newId(), units))] }
    })
  }

  // Converts everything recorded in one field (and goals on it) to another unit
  const changeFieldUnit = (trackerId, fieldId, kind, from, to) => {
    setData(d => convertFieldData(d, trackerId, fieldId, kind, from, to))
  }

  // Back to a fresh account: the starter trackers and nothing logged
  const clearData = () => {
    setData(defaultData(units))
  }

  // Called at log out. Once everything is in the cloud this browser's copy is removed, so notes don't stay behind on a shared computer
  const forgetLocalCopy = () => clearLocalCopy(userId)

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
        changeFieldUnit,
        deleteTracker,
        restoreStarters,
        clearData,
        exportData,
        importData,
        setupFileHandle,
        loadFromFile,
        fileHandle,
        fileStatus,
        sync,
        migration,
        uploadLocal,
        skipUpload,
        retrySync,
        forgetLocalCopy,
      }}
    >
      {isLoaded ? children : (
        <div className="min-h-screen flex items-center justify-center text-gray-600" role="status">Loading your data...</div>
      )}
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
