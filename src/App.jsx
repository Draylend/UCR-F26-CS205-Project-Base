import { useState } from 'react'
import { HealthDataProvider, useHealthData } from './context/HealthDataContext'
import Tracker from './modules/Tracker'
import Dashboard from './components/Dashboard'
import TrackerEditor from './components/TrackerEditor'
import RestoreStarters from './components/RestoreStarters'
import HistoryView from './components/HistoryView'
import FileManager from './components/FileManager'

// Every tracker gets a tab between these two groups, followed by the "+" button
const TABS_BEFORE = [{ id: 'dashboard', label: 'Dashboard' }]

const TABS_AFTER = [
  { id: 'history', label: 'History' },
  { id: 'data', label: 'Data Management' },
]

function AppContent() {
  const { trackers } = useHealthData().data
  const [activeTab, setActiveTab] = useState('dashboard')

  const trackerTabs = trackers.map((tracker) => ({ id: `tracker-${tracker.id}`, label: tracker.name }))
  const activeTracker = trackers.find((tracker) => `tracker-${tracker.id}` === activeTab)

  const renderTab = (t) => (
    <button
      key={t.id}
      onClick={() => setActiveTab(t.id)}
      className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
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
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            Health Tracker
          </h1>
          <p className="text-gray-600">
            Track your mood, sleep, exercise, nutrition, and anything else you care about
          </p>
        </header>

        <div className="mb-6 border-b border-gray-200">
          <nav className="flex space-x-8 overflow-x-auto">
            {TABS_BEFORE.map(renderTab)}
            {trackerTabs.map(renderTab)}
            <button
              onClick={() => setActiveTab('new-tracker')}
              aria-label="Add tracker"
              title="Add tracker"
              className={`self-center shrink-0 w-8 h-8 rounded-full border text-xl leading-none transition-colors ${
                activeTab === 'new-tracker'
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-indigo-300 text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              +
            </button>
            {TABS_AFTER.map(renderTab)}
          </nav>
        </div>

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
      </div>
    </div>
  )
}

function App() {
  return (
    <HealthDataProvider>
      <AppContent />
    </HealthDataProvider>
  )
}

export default App
