import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { MIN_PASSWORD } from './AuthScreen'
import { MODES, PRESETS, contrastWithWhite, isHex } from '../utils/theme'

const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'
const buttonClass = (disabled) => `px-4 py-2 rounded-lg font-medium transition-colors ${disabled ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`

function Section({ title, description, children }) {
  return (
    <section className="bg-white rounded-lg shadow-md p-4 sm:p-6">
      <h2 className="text-xl font-semibold text-gray-800">{title}</h2>
      {description && <p className="text-sm text-gray-600 mt-1">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Message({ result }) {
  if (!result) return null
  return result.error
    ? <p role="alert" className="mt-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{result.error}</p>
    : <p role="status" className="mt-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">{result.ok}</p>
}

function ProfileSection() {
  const { user, updateProfile } = useAuth()
  const current = user?.user_metadata?.name ?? ''
  const [name, setName] = useState(current)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const trimmed = name.trim()
  const disabled = busy || !trimmed || trimmed === current

  const submit = async (event) => {
    event.preventDefault()
    if (disabled) return
    setBusy(true)
    const { error } = await updateProfile({ name: trimmed })
    setResult(error ? { error } : { ok: 'Name saved.' })
    setBusy(false)
  }

  return (
    <Section title="Profile">
      <form onSubmit={submit}>
        <label className="block text-sm text-gray-600">
          Name
          <input type="text" maxLength={50} autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setResult(null) }} className={inputClass} />
        </label>
        <div className="mt-3"><button type="submit" disabled={disabled} className={buttonClass(disabled)}>Save name</button></div>
        <Message result={result} />
      </form>
    </Section>
  )
}

function AppearanceSection() {
  const { theme, setTheme, resetTheme } = useTheme()
  const { user, saveMetadata } = useAuth()
  const celebrate = user?.user_metadata?.celebrate !== false
  const label = { light: 'Light', dark: 'Dark', system: 'Match device' }

  return (
    <Section title="Appearance" description="Saved to your account, so it follows you to other devices.">
      <div role="radiogroup" aria-label="Color mode" className="inline-flex rounded-lg border border-gray-300 overflow-hidden">
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={theme.mode === mode}
            onClick={() => setTheme({ mode })}
            className={`px-4 py-2 text-sm font-medium ${theme.mode === mode ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
          >
            {label[mode]}
          </button>
        ))}
      </div>

      <h3 className="mt-6 text-sm font-medium text-gray-700">Color scheme</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map((preset) => {
          const active = preset.primary === theme.primary && preset.secondary === theme.secondary
          return (
            <button
              key={preset.name}
              type="button"
              onClick={() => setTheme({ primary: preset.primary, secondary: preset.secondary })}
              aria-pressed={active}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-gray-700 ${active ? 'border-indigo-600 ring-2 ring-indigo-200' : 'border-gray-300 hover:bg-gray-50'}`}
            >
              <span className="inline-flex" aria-hidden="true">
                <span className="w-4 h-4 rounded-full border border-white" style={{ background: preset.primary }} />
                <span className="w-4 h-4 rounded-full border border-white -ml-1" style={{ background: preset.secondary }} />
              </span>
              {preset.name}
            </button>
          )
        })}
      </div>

      <div className="mt-4 grid sm:grid-cols-2 gap-4">
        {[['primary', 'Primary color', 'Buttons, links and highlights'], ['secondary', 'Secondary color', 'Backgrounds and accents']].map(([key, title, hint]) => (
          <label key={key} className="block text-sm text-gray-600">
            {title}
            <span className="flex items-center gap-3 mt-1">
              <input
                type="color"
                value={theme[key]}
                onChange={(e) => isHex(e.target.value) && setTheme({ [key]: e.target.value })}
                className="h-10 w-14 rounded border border-gray-300 cursor-pointer"
              />
              <span className="text-xs text-gray-500">{theme[key].toUpperCase()} · {hint}</span>
            </span>
          </label>
        ))}
      </div>
      {contrastWithWhite(theme.primary) < 3 && (
        <p className="mt-3 text-sm text-amber-700">That primary color is very light, so white text on buttons may be hard to read. A darker shade works better.</p>
      )}
      <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={celebrate} onChange={(e) => saveMetadata('celebrate', e.target.checked)} />
        Celebrate reaching a goal with confetti
      </label>
      <div className="mt-4"><button type="button" onClick={resetTheme} className="text-sm text-indigo-600 hover:underline">Reset to default</button></div>
    </Section>
  )
}

function UnitsSection() {
  const { user, saveUnits } = useAuth()
  const units = user?.user_metadata?.units ?? 'imperial'
  const [result, setResult] = useState(null)

  const choose = async (next) => {
    const { error } = await saveUnits(next)
    setResult(error ? { error } : { ok: 'Saved.' })
  }

  return (
    <Section title="Units" description="Weight, distance and other measurements start in this system when you add a new field or tracker. Each number field's unit can still be changed in the tracker editor, which converts the values you already recorded.">
      <div role="radiogroup" aria-label="Preferred units" className="inline-flex rounded-lg border border-gray-300 overflow-hidden">
        {[['imperial', 'Imperial (lbs, mi, °F)'], ['metric', 'Metric (kg, km, °C)']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={units === id}
            onClick={() => choose(id)}
            className={`px-4 py-2 text-sm font-medium ${units === id ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Message result={result} />
    </Section>
  )
}

function PasswordSection() {
  const { changePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const problem = password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : password !== confirm ? 'The two passwords do not match.' : ''

  const submit = async (event) => {
    event.preventDefault()
    if (problem || busy) return
    setBusy(true)
    const { error } = await changePassword(password)
    setResult(error ? { error } : { ok: 'Password changed.' })
    if (!error) { setPassword(''); setConfirm('') }
    setBusy(false)
  }

  return (
    <Section title="Password">
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm text-gray-600">
          New password
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setResult(null) }} className={inputClass} />
        </label>
        <label className="block text-sm text-gray-600">
          Confirm new password
          <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setResult(null) }} className={inputClass} />
        </label>
        {problem && (password || confirm) && <p className="text-xs text-amber-700">{problem}</p>}
        <button type="submit" disabled={Boolean(problem) || busy} className={buttonClass(Boolean(problem) || busy)}>Change password</button>
        <Message result={result} />
      </form>
    </Section>
  )
}

function EmailSection() {
  const { user, changeEmail } = useAuth()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const address = email.trim()
  const valid = /^\S+@\S+\.\S+$/.test(address) && address.toLowerCase() !== user?.email?.toLowerCase()

  const submit = async (event) => {
    event.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    const { error } = await changeEmail(address)
    setResult(error ? { error } : { ok: `We sent a confirmation link to ${address}. Your email changes after you click it; until then you keep logging in with ${user?.email}.` })
    if (!error) setEmail('')
    setBusy(false)
  }

  return (
    <Section title="Email" description={`Currently ${user?.email}`}>
      <form onSubmit={submit}>
        <label className="block text-sm text-gray-600">
          New email address
          <input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setResult(null) }} className={inputClass} />
        </label>
        <div className="mt-3"><button type="submit" disabled={!valid || busy} className={buttonClass(!valid || busy)}>Change email</button></div>
        <Message result={result} />
      </form>
    </Section>
  )
}

// A page of its own, opened by clicking your name
function AccountPage({ onBack, onTour, onLogOut }) {
  return (
    <div className="max-w-2xl mx-auto space-y-6" data-testid="account-page">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-gray-800">Account</h1>
        <button onClick={onBack} className="px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium">Back to app</button>
      </div>
      <ProfileSection />
      <AppearanceSection />
      <UnitsSection />
      <PasswordSection />
      <EmailSection />
      <Section title="Help">
        <p className="mt-1 text-sm text-gray-600">A short walkthrough of trackers, the dashboard, analytics and your data.</p>
        <button onClick={onTour} className={`mt-3 ${buttonClass(false)}`}>Show the tutorial</button>
      </Section>
      <button onClick={onLogOut} className="sm:hidden w-full px-4 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium bg-white hover:bg-gray-50">Log out</button>
    </div>
  )
}

export default AccountPage
