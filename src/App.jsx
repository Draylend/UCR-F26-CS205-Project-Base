import { useState } from 'react'
import { HealthDataProvider, useHealthData } from './context/HealthDataContext'
import MoodTracker from './modules/MoodTracker'
import SleepTracker from './modules/SleepTracker'
import ExerciseTracker from './modules/ExerciseTracker'
import WeightTracker from './modules/WeightTracker'
import NutritionTracker from './modules/NutritionTracker'
import CustomTracker from './modules/CustomTracker'
import Dashboard from './components/Dashboard'
import DailyGraph from './components/DailyGraph'
import WeeklyGraph from './components/WeeklyGraph'
import AnalyticsPanel from './components/analytics/AnalyticsPanel'
import SleepWeeklyGraph from './components/SleepWeeklyGraph'
import ExerciseWeeklyGraph from './components/ExerciseWeeklyGraph'
import NutritionWeeklyGraph from './components/NutritionWeeklyGraph'
import WeightGraph from './components/WeightGraph'
import CustomTrackerEditor from './components/CustomTrackerEditor'
import HistoryView from './components/HistoryView'
import FileManager from './components/FileManager'

// Custom tracker tabs are inserted between these two groups, followed by the "+" button
const TABS_BEFORE = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'mood', label: 'Mood' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'exercise', label: 'Exercise' },
  { id: 'nutrition', label: 'Nutrition' },
]

const TABS_AFTER = [
  { id: 'history', label: 'History' },
  { id: 'data', label: 'Data Management' },
]

function AppContent() {
  const { customTrackers } = useHealthData().data
  const [activeTab, setActiveTab] = useState('dashboard')

  const customTabs = customTrackers.map((tracker) => ({ id: `custom-${tracker.id}`, label: tracker.name }))
  const activeCustomTracker = customTrackers.find((tracker) => `custom-${tracker.id}` === activeTab)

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
            {customTabs.map(renderTab)}
            <button
              onClick={() => setActiveTab('new-tracker')}
              aria-label="Add custom tracker"
              title="Add custom tracker"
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

        {activeTab === 'mood' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <MoodTracker />
              <DailyGraph />
              <WeeklyGraph />
            </div>
            <AnalyticsPanel trackerKey="mood" />
          </div>
        )}

        {activeTab === 'sleep' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SleepTracker />
              <SleepWeeklyGraph />
            </div>
            <AnalyticsPanel trackerKey="sleep" />
          </div>
        )}

        {activeTab === 'exercise' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ExerciseTracker />
              <ExerciseWeeklyGraph />
              <WeightTracker />
              <WeightGraph />
            </div>
            <AnalyticsPanel trackerKey="exercise" />
          </div>
        )}

        {activeTab === 'nutrition' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <NutritionTracker />
              <NutritionWeeklyGraph />
            </div>
            <AnalyticsPanel trackerKey="nutrition" />
          </div>
        )}

        {activeCustomTracker && (
          <CustomTracker
            key={activeCustomTracker.id}
            tracker={activeCustomTracker}
            onDeleted={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'new-tracker' && (
          <CustomTrackerEditor
            tracker={null}
            onDone={(id) => setActiveTab(`custom-${id}`)}
            onCancel={() => setActiveTab('dashboard')}
          />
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
