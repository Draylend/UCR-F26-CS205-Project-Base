import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { useHealthData } from './HealthDataContext'
import { DEFAULT_PREFS, normalizePrefs, toggleFavorite, togglePin, visibleItems } from '../utils/dashboardPrefs'

const DashboardContext = createContext()
const cacheKey = (userId) => `healthDashboard:${userId}`

function readCache(userId) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(userId)))
  } catch {
    return null
  }
}

// The dashboard layout lives in the account (so it follows you between devices) with a copy in this browser
export function DashboardProvider({ children }) {
  const { user, saveMetadata } = useAuth()
  const { data } = useHealthData()
  const [raw, setRaw] = useState(() => user?.user_metadata?.dashboard ?? readCache(user?.id) ?? DEFAULT_PREFS)
  const timer = useRef(null)

  const remoteKey = JSON.stringify(user?.user_metadata?.dashboard ?? null)
  useEffect(() => {
    if (user?.user_metadata?.dashboard) setRaw(user.user_metadata.dashboard)
  }, [remoteKey])

  const prefs = useMemo(() => normalizePrefs(raw, data.trackers), [raw, data.trackers])

  const update = (change) => {
    const next = change(prefs, data.trackers)
    setRaw(next)
    try { localStorage.setItem(cacheKey(user.id), JSON.stringify(next)) } catch { /* not remembered on this device */ }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => saveMetadata('dashboard', next), 500)
  }

  const value = {
    prefs,
    visible: useMemo(() => visibleItems(prefs, data.trackers), [prefs, data.trackers]),
    setView: (view) => update((p) => ({ ...p, view })),
    toggleFavorite: (key) => update((p, trackers) => toggleFavorite(p, key, trackers)),
    togglePin: (key) => update((p, trackers) => togglePin(p, key, trackers)),
    reset: () => update((p) => ({ ...DEFAULT_PREFS, summaries: p.summaries, periods: p.periods })),
    setSummary: (trackerId, cfg) => update((p) => {
      const summaries = { ...p.summaries }
      if (cfg) summaries[trackerId] = cfg
      else delete summaries[trackerId]
      return { ...p, summaries }
    }),
    setPeriod: (trackerId, period) => update((p) => ({ ...p, periods: { ...p.periods, [trackerId]: period } })),
  }
  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
}

export function useDashboard() {
  const context = useContext(DashboardContext)
  if (!context) throw new Error('useDashboard must be used within DashboardProvider')
  return context
}
