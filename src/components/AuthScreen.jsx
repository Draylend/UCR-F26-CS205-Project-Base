import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'
export const MIN_PASSWORD = 8

const TITLES = {
  login: 'Log in',
  signup: 'Create an account',
  reset: 'Reset your password',
  newPassword: 'Choose a new password',
}

// The one screen for logging in, signing up, asking for a reset link, and choosing a new password after that link
function AuthScreen() {
  const { recovery, signIn, signUp, requestPasswordReset, setNewPassword } = useAuth()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const current = recovery ? 'newPassword' : mode
  const needsConfirm = current === 'signup' || current === 'newPassword'
  const needsPassword = current !== 'reset'
  const needsEmail = current !== 'newPassword'

  const problem = (() => {
    if (current === 'signup' && !name.trim()) return 'Enter your name.'
    if (needsEmail && !/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.'
    if (needsPassword && password.length < (current === 'login' ? 1 : MIN_PASSWORD)) {
      return current === 'login' ? 'Enter your password.' : `Use at least ${MIN_PASSWORD} characters for your password.`
    }
    if (needsConfirm && password !== confirm) return 'The two passwords do not match.'
    return ''
  })()

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setNotice('')
    setPassword('')
    setConfirm('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (problem || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    const address = email.trim()

    if (current === 'login') {
      const { error: failure } = await signIn(address, password)
      if (failure) setError(failure)
    } else if (current === 'signup') {
      const { error: failure, needsConfirmation } = await signUp(address, password, name.trim())
      if (failure) setError(failure)
      else if (needsConfirmation) {
        setNotice(`We sent a confirmation link to ${address}. Click it, then come back and log in.`)
        setMode('login')
        setPassword('')
        setConfirm('')
      }
    } else if (current === 'reset') {
      const { error: failure } = await requestPasswordReset(address)
      if (failure) setError(failure)
      // The wording is the same whether or not the address has an account, so this can't be used to find out
      else setNotice('If an account exists for that email, a reset link is on its way.')
    } else {
      const { error: failure } = await setNewPassword(password)
      if (failure) setError(failure)
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <h1 className="sr-only">Health Tracker</h1>
        <Logo variant="login" className="mx-auto mb-3 h-28 sm:h-32" />
        <p className="text-gray-600 text-center mb-6">Track your mood, sleep, exercise, nutrition, and more</p>

        <form onSubmit={handleSubmit} noValidate className="bg-white rounded-lg shadow-lg p-6 space-y-4">
          <h2 className="text-2xl font-semibold text-gray-800">{TITLES[current]}</h2>

          {notice && <p role="status" className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">{notice}</p>}

          {current === 'signup' && (
            <label className="block text-sm text-gray-600">
              Name
              <input
                type="text"
                autoComplete="name"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {needsEmail && (
            <label className="block text-sm text-gray-600">
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {needsPassword && (
            <label className="block text-sm text-gray-600">
              {current === 'newPassword' ? 'New password' : 'Password'}
              <input
                type="password"
                autoComplete={current === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {needsConfirm && (
            <label className="block text-sm text-gray-600">
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {error && <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}

          <button
            type="submit"
            disabled={Boolean(problem) || busy}
            className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
              problem || busy ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {busy ? 'Please wait...' : { login: 'Log in', signup: 'Sign up', reset: 'Send reset link', newPassword: 'Save new password' }[current]}
          </button>
          {problem && (name || email || password || confirm) && <p className="text-xs text-amber-700 -mt-2">{problem}</p>}

          {!recovery && (
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              {current === 'login' && (
                <>
                  <button type="button" onClick={() => switchMode('signup')} className="text-indigo-600 hover:underline">Create an account</button>
                  <button type="button" onClick={() => switchMode('reset')} className="text-gray-600 hover:underline">Forgot password?</button>
                </>
              )}
              {current === 'signup' && (
                <button type="button" onClick={() => switchMode('login')} className="text-indigo-600 hover:underline">I already have an account</button>
              )}
              {current === 'reset' && (
                <button type="button" onClick={() => switchMode('login')} className="text-indigo-600 hover:underline">Back to log in</button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}

export default AuthScreen
