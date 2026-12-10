import { useState } from 'react'
import { HealthDataProvider, useHealthData } from './context/HealthDataContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import AuthScreen from './components/AuthScreen'
import Tracker from './modules/Tracker'
import Dashboard from './components/Dashboard'
import TrackerEditor from './components/TrackerEditor'
import RestoreStarters from './components/RestoreStarters'
import HistoryView from './components/HistoryView'
import FileManager from './components/FileManager'
import AccountPage from './components/AccountPage'
import TrackerName from './components/TrackerName'
import { ThemeProvider } from './context/ThemeContext'
import { SyncStatus, MigrationBanner } from './components/SyncStatus'

// Every tracker gets a tab between these two groups, followed by the "+" button
const TABS_BEFORE = [{ id: 'dashboard', label: 'Dashboard' }]

const TABS_AFTER = [
  { id: 'history', label: 'History' },
  { id: 'data', label: 'Data Management' },
]

function AppContent() {
  const { data: { trackers }, sync, forgetLocalCopy } = useHealthData()
  const { user, signOut } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [showAccount, setShowAccount] = useState(false)
  const displayName = user?.user_metadata?.name || user?.email

  const trackerTabs = trackers.map((tracker) => ({ id: `tracker-${tracker.id}`, label: <TrackerName tracker={tracker} />, color: tracker.color }))
  const activeTracker = trackers.find((tracker) => `tracker-${tracker.id}` === activeTab)

  // Changes that never reached the cloud stay in this browser, so ask before leaving them behind
  const logOut = () => {
    if (sync.status !== 'synced') {
      const ok = window.confirm('Some changes have not been saved to your account yet. They stay on this device and upload next time you log in here. Log out anyway?')
      if (!ok) return
    } else {
      forgetLocalCopy()
    }
    signOut()
  }

  const renderTab = (t, className = '') => (
    <button
      key={t.id}
      onClick={() => setActiveTab(t.id)}
      style={t.color && activeTab === t.id ? { borderColor: t.color } : undefined}
      className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${className} ${
        activeTab === t.id
          ? 'border-indigo-500 text-indigo-600'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
      }`}
    >
      {t.label}
    </button>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              Health Tracker
            </h1>
            <p className="text-gray-600">
              Track your mood, sleep, exercise, nutrition, and anything else you care about
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
            <SyncStatus />
            <button
              onClick={() => setShowAccount(true)}
              data-testid="account-link"
              title="Account settings"
              className="truncate max-w-[14rem] font-medium text-gray-700 hover:text-indigo-600 hover:underline"
            >
              {displayName}
            </button>
            <button
              onClick={logOut}
              className="px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
            >
              Log out
            </button>
          </div>
        </header>

        {showAccount ? <AccountPage onBack={() => setShowAccount(false)} /> : (
        <>
        <div className="mb-6 border-b border-gray-200">
          <nav className="flex space-x-8 overflow-x-auto">
            {TABS_BEFORE.map(renderTab)}
            {trackerTabs.map(renderTab)}
            <button
              onClick={() => setActiveTab('new-tracker')}
              aria-label="Add tracker"
              title="Add tracker"
              className={`self-center shrink-0 w-8 h-8 rounded-full border text-xl leading-none flex items-center justify-center pb-[3px] transition-colors ${
                activeTab === 'new-tracker'
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-indigo-300 text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              +
            </button>
            {TABS_AFTER.map((t, i) => renderTab(t, i === 0 ? '!ml-auto' : ''))}
          </nav>
        </div>

        <MigrationBanner />

        {activeTab === 'dashboard' && <Dashboard />}

        {activeTracker && (
          <Tracker
            key={activeTracker.id}
            tracker={activeTracker}
            onDeleted={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'new-tracker' && (
          <>
            <RestoreStarters />
            <TrackerEditor
              tracker={null}
              onDone={(id) => setActiveTab(`tracker-${id}`)}
              onCancel={() => setActiveTab('dashboard')}
            />
          </>
        )}

        {activeTab === 'history' && (
          <HistoryView />
        )}

        {activeTab === 'data' && (
          <FileManager />
        )}
        </>
        )}
      </div>
    </div>
  )
}

// Shows the login screen until someone is signed in; each account gets its own data
function Gate() {
  const { configured, loading, session, recovery, user } = useAuth()

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-600">Loading...</div>
  if (!session || recovery) return <AuthScreen />

  return (
    <HealthDataProvider key={user.id} userId={user.id}>
      <AppContent />
    </HealthDataProvider>
  )
}

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Gate />
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App
