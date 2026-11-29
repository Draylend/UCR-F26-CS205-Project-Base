import { useState } from 'react'
import { HealthDataProvider } from './context/HealthDataContext'
import MoodTracker from './modules/MoodTracker'
import SleepTracker from './modules/SleepTracker'
import ExerciseTracker from './modules/ExerciseTracker'
import WeightTracker from './modules/WeightTracker'
import NutritionTracker from './modules/NutritionTracker'
import Dashboard from './components/Dashboard'
import DailyGraph from './components/DailyGraph'
import WeeklyGraph from './components/WeeklyGraph'
import SleepWeeklyGraph from './components/SleepWeeklyGraph'
import ExerciseWeeklyGraph from './components/ExerciseWeeklyGraph'
import NutritionWeeklyGraph from './components/NutritionWeeklyGraph'
import WeightGraph from './components/WeightGraph'
import HistoryView from './components/HistoryView'
import FileManager from './components/FileManager'

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'mood', label: 'Mood' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'exercise', label: 'Exercise' },
  { id: 'nutrition', label: 'Nutrition' },
  { id: 'history', label: 'History' },
  { id: 'data', label: 'Data Management' },
]

function App() {
  const [activeTab, setActiveTab] = useState('dashboard')

  return (
    <HealthDataProvider>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <header className="mb-8">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              Health Tracker
            </h1>
            <p className="text-gray-600">
              Track your mood, sleep, exercise, and nutrition over time
            </p>
          </header>

          <div className="mb-6 border-b border-gray-200">
            <nav className="flex space-x-8 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {activeTab === 'dashboard' && <Dashboard />}

          {activeTab === 'mood' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <MoodTracker />
              <DailyGraph />
              <WeeklyGraph />
            </div>
          )}

          {activeTab === 'sleep' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SleepTracker />
              <SleepWeeklyGraph />
            </div>
          )}

          {activeTab === 'exercise' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ExerciseTracker />
              <ExerciseWeeklyGraph />
              <WeightTracker />
              <WeightGraph />
            </div>
          )}

          {activeTab === 'nutrition' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <NutritionTracker />
              <NutritionWeeklyGraph />
            </div>
          )}

          {activeTab === 'history' && (
            <HistoryView />
          )}

          {activeTab === 'data' && (
            <FileManager />
          )}
        </div>
      </div>
    </HealthDataProvider>
  )
}

export default App
