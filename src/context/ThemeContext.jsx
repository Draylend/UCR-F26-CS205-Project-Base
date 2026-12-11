import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { DEFAULT_THEME, applyTheme, cacheTheme, normalizeTheme, readCachedTheme } from '../utils/theme'

const ThemeContext = createContext()
const query = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null)

// Keeps the theme in the account (so it follows you to other devices) and in this browser (so there is no flash on load)
export function ThemeProvider({ children }) {
  const { user, saveTheme } = useAuth()
  const [theme, setThemeState] = useState(readCachedTheme)
  const [systemDark, setSystemDark] = useState(() => Boolean(query()?.matches))
  const saveTimer = useRef(null)

  // The account's saved theme wins when someone logs in
  const remote = user?.user_metadata?.theme
  const remoteKey = JSON.stringify(remote ?? null)
  useEffect(() => {
    if (remote) setThemeState(normalizeTheme(remote))
  }, [user?.id, remoteKey])

  useEffect(() => {
    const media = query()
    if (!media) return undefined
    const listener = (event) => setSystemDark(event.matches)
    media.addEventListener?.('change', listener)
    return () => media.removeEventListener?.('change', listener)
  }, [])

  useEffect(() => {
    applyTheme(theme, systemDark)
    cacheTheme(theme)
  }, [theme, systemDark])

  const setTheme = (patch) => {
    const next = normalizeTheme({ ...theme, ...patch })
    setThemeState(next)
    if (user) {
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => saveTheme(next), 500) // a color picker fires many times while dragging
    }
  }

  const resetTheme = () => setTheme(DEFAULT_THEME)

  return <ThemeContext.Provider value={{ theme, setTheme, resetTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider')
  return context
}
