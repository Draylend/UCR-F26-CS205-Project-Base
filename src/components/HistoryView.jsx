import { useState, useMemo } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatClock } from '../utils/helpers'
import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from '../utils/labels'

const TRACKERS = {
  moodEntries: {
    label: 'Mood',
    main: (entry) => `Mood: ${entry.mood} - ${MOOD_LABELS[entry.mood]}`,
    detail: (entry) => entry.time,
  },
  sleepEntries: {
    label: 'Sleep',
    main: (entry) => `${entry.hours} hrs - ${SLEEP_QUALITY_LABELS[entry.quality]}`,
    detail: (entry) => `${formatClock(entry.bedtime)}-${formatClock(entry.wakeTime)}`,
  },
}

function HistoryView() {
  const { data, deleteEntry } = useHealthData()
  const [type, setType] = useState('moodEntries')
  const tracker = TRACKERS[type]
  const entries = data[type]

  const groupedByDate = useMemo(() => {
    const grouped = {}
    ;[...entries].sort((a, b) => b.id - a.id).forEach(entry => {
      if (!grouped[entry.date]) {
        grouped[entry.date] = []
      }
      grouped[entry.date].push(entry)
    })
    return grouped
  }, [entries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold text-gray-800">{tracker.label} History</h2>
        <div className="flex space-x-2">
          {Object.entries(TRACKERS).map(([key, { label }]) => (
            <button
              key={key}
              onClick={() => setType(key)}
              className={`px-3 py-1 rounded-lg text-sm font-medium border transition-colors ${
                type === key
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      
      {Object.keys(groupedByDate).length === 0 ? (
        <p className="text-gray-500 text-center py-8">
          No history yet. Start logging your {tracker.label.toLowerCase()} to see it here.
        </p>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByDate)
            .sort((a, b) => new Date(b[0]) - new Date(a[0]))
            .map(([date, dayEntries]) => (
              <div key={date} className="border-b border-gray-200 pb-4 last:border-b-0">
                <h3 className="text-lg font-semibold text-gray-700 mb-3">{date}</h3>
                <div className="space-y-2">
                  {dayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex justify-between items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex-1">
                        <span className="font-medium text-gray-800">
                          {tracker.main(entry)}
                        </span>
                        <span className="text-gray-500 text-sm ml-2">
                          • {tracker.detail(entry)}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete this ${tracker.label.toLowerCase()} entry?`)) {
                            deleteEntry(type, entry.id)
                          }
                        }}
                        className="text-red-500 hover:text-red-700 font-medium text-sm ml-4 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                        title="Delete this entry"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

export default HistoryView
