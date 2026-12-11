import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase'

const AuthContext = createContext()

// Turns Supabase's error text into something a person can act on
function friendly(error) {
  const message = error?.message ?? ''
  if (/invalid login credentials/i.test(message)) return 'That email and password do not match.'
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Check your inbox for the link.'
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Please wait a few minutes and try again.'
  if (/password.*(at least|short|weak)/i.test(message)) return message
  return message || 'Something went wrong. Please try again.'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isConfigured)
  // True after someone opens the link in a password-reset email, until they choose a new password
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    if (!supabase) return undefined
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
      setLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Each action returns { error } with a readable message, or { error: null } (and sometimes a notice)
  const signUp = async (email, password, name) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } })
    if (error) return { error: friendly(error) }
    // With email confirmation on, an address that already has an account comes back with no identities
    if (data.user && data.user.identities?.length === 0) return { error: 'An account with this email already exists. Try logging in.' }
    // No session yet means the person still has to click the link in the confirmation email
    return { error: null, needsConfirmation: !data.session }
  }

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error ? friendly(error) : null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const requestPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    return { error: error ? friendly(error) : null }
  }

  // Account settings. Name and theme live in the account's metadata, so they follow you to other devices.
  const updateProfile = async ({ name }) => {
    const { error } = await supabase.auth.updateUser({ data: { name } })
    return { error: error ? friendly(error) : null }
  }

  const saveTheme = async (theme) => {
    const { error } = await supabase.auth.updateUser({ data: { theme } })
    if (error) console.error('Could not save the theme to your account:', error.message)
  }

  // Small per-account settings (dashboard layout, preferences) kept in the account's metadata
  const saveMetadata = async (key, value) => {
    const { error } = await supabase.auth.updateUser({ data: { [key]: value } })
    if (error) console.error(`Could not save ${key} to your account:`, error.message)
  }

  const saveUnits = async (units) => {
    const { error } = await supabase.auth.updateUser({ data: { units } })
    return { error: error ? friendly(error) : null }
  }

  const changePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    return { error: error ? friendly(error) : null }
  }

  // Supabase emails a confirmation link; the address only changes after it is clicked
  const changeEmail = async (email) => {
    const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: window.location.origin })
    return { error: error ? friendly(error) : null }
  }

  const setNewPassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) setRecovery(false)
    return { error: error ? friendly(error) : null }
  }

  return (
    <AuthContext.Provider
      value={{
        configured: isConfigured,
        loading,
        session,
        user: session?.user ?? null,
        recovery,
        signUp,
        signIn,
        signOut,
        requestPasswordReset,
        setNewPassword,
        updateProfile,
        saveTheme,
        saveUnits,
        saveMetadata,
        changePassword,
        changeEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
