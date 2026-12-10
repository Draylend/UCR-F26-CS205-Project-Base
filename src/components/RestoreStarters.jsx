import { useHealthData } from '../context/HealthDataContext'
import { STARTERS } from '../utils/starters'

// Offers to bring back starter trackers (Mood, Sleep, ...) that were deleted
function RestoreStarters({ onRestored }) {
  const { data, restoreStarters } = useHealthData()
  const missing = Object.keys(STARTERS).filter((key) => !data.trackers.some((tracker) => tracker.starter === key))
  if (missing.length === 0) return null

  return (
    <div className="bg-white rounded-lg shadow-lg p-4 mb-6 lg:max-w-3xl">
      <p className="text-sm text-gray-600 mb-2">Deleted a starter tracker? You can bring it back (without its old entries):</p>
      <div className="flex flex-wrap gap-2">
        {missing.map((key) => (
          <button
            key={key}
            onClick={() => { restoreStarters([key]); onRestored?.() }}
            className="px-3 py-1 rounded-lg text-sm font-medium border border-indigo-300 text-indigo-700 hover:bg-indigo-50"
          >
            Restore {STARTERS[key].name}
          </button>
        ))}
      </div>
    </div>
  )
}

export default RestoreStarters
