import { useCallback, useState } from 'react'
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
import { DashboardProvider } from './context/DashboardContext'
import { CelebrationLayer } from './components/Celebration'
import { SyncStatus, MigrationBanner } from './components/SyncStatus'
import TabBar from './components/TabBar'
import Tour from './components/Tour'
import Logo from './components/Logo'

// Every tracker gets a tab between these two groups, followed by the "+" button
const TABS_BEFORE = [{ id: 'dashboard', label: 'Dashboard' }]

const TABS_AFTER = [
  { id: 'history', label: 'History', name: 'History' },
  { id: 'data', label: 'Data Management', name: 'Data Management' },
]

function AppContent() {
  const { data: { trackers }, sync, forgetLocalCopy } = useHealthData()
  const { user, signOut, saveMetadata } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [showAccount, setShowAccount] = useState(false)
  // The welcome tour shows once per account (remembered in the account, with a copy on this device)
  const tourKey = `healthTour:${user.id}`
  const [tourOpen, setTourOpen] = useState(() => {
    if (user?.user_metadata?.onboarded) return false
    try { return !localStorage.getItem(tourKey) } catch { return true }
  })
  const closeTour = useCallback(() => {
    setTourOpen(false)
    try { localStorage.setItem(tourKey, '1') } catch { /* remembered in the account instead */ }
    if (!user?.user_metadata?.onboarded) saveMetadata('onboarded', true)
  }, [tourKey, user, saveMetadata])
  const displayName = user?.user_metadata?.name || user?.email

  const trackerTabs = trackers.map((tracker) => ({ id: `tracker-${tracker.id}`, label: <TrackerName tracker={tracker} />, name: tracker.name, color: tracker.color }))
  const activeTracker = trackers.find((tracker) => `tracker-${tracker.id}` === activeTab)

  // Lets the tour show the page each step talks about
  const showForTour = (where) => {
    setShowAccount(false)
    if (where === 'tracker') { if (trackers[0]) setActiveTab(`tracker-${trackers[0].id}`) } else setActiveTab(where)
  }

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

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-3 sm:py-8 max-w-7xl">
        <header className="mb-3 sm:mb-8 flex flex-wrap items-center sm:items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-col gap-3">
            <Logo variant="dashboard" className="h-12 sm:h-20" />
            <p className="hidden sm:block text-gray-600">
              Tracking everything you care about in one place
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3 text-sm text-gray-600">
            <SyncStatus />
            <button
              onClick={() => setShowAccount(true)}
              data-testid="account-link"
              title="Account settings"
              aria-label={`Account settings for ${displayName}`}
              className="tap-exempt flex items-center justify-center w-9 h-9 sm:w-auto sm:h-auto rounded-full sm:rounded-none bg-indigo-600 text-white sm:bg-transparent sm:text-gray-700 font-semibold sm:font-medium sm:truncate sm:max-w-[14rem] sm:px-2 hover:bg-indigo-700 sm:hover:bg-transparent sm:hover:text-indigo-600 sm:hover:underline"
            >
              <span className="sm:hidden" aria-hidden="true">{String(displayName ?? '?').trim().charAt(0).toUpperCase()}</span>
              <span className="hidden sm:inline">{displayName}</span>
            </button>
            <button
              onClick={logOut}
              className="hidden sm:inline-block px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
            >
              Log out
            </button>
          </div>
        </header>

        {showAccount ? <AccountPage onLogOut={logOut} onBack={() => setShowAccount(false)} onTour={() => { setShowAccount(false); setActiveTab('dashboard'); setTourOpen(true) }} /> : (
        <>
        <div className="mb-4 sm:mb-6 border-b border-gray-200 relative max-sm:sticky max-sm:top-0 max-sm:z-20 max-sm:-mx-4 max-sm:px-4 app-bar">
          <TabBar
            before={TABS_BEFORE}
            trackers={trackerTabs}
            after={TABS_AFTER}
            active={activeTab}
            onSelect={setActiveTab}
          />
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
      {tourOpen && <Tour name={user?.user_metadata?.name} go={showForTour} onClose={closeTour} />}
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
      <DashboardProvider>
        <AppContent />
        <CelebrationLayer />
      </DashboardProvider>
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
