import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatClock } from '../utils/helpers'
import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from '../utils/labels'
import EntryRow from './EntryRow'
import { describeEntry } from '../utils/customTrackers'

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
  exerciseEntries: {
    label: 'Exercise',
    main: (entry) => `${entry.type} - ${entry.duration} min`,
    detail: (entry) => `${entry.calories} kcal burned`,
  },
  nutritionEntries: {
    label: 'Nutrition',
    main: (entry) => `${entry.meal} - ${entry.calories} kcal`,
    detail: (entry) => formatClock(entry.time),
  },
  weightEntries: {
    label: 'Weight',
    main: (entry) => `${entry.weight} lbs`,
  },
}

function HistoryView() {
  const { data } = useHealthData()
  const [type, setType] = useState('moodEntries')

  // Built-in trackers plus one toggle per custom tracker
  const trackers = {
    ...TRACKERS,
    ...Object.fromEntries(data.customTrackers.map((custom) => [`custom-${custom.id}`, {
      label: custom.name,
      dataKey: 'customEntries',
      entries: data.customEntries.filter(entry => entry.trackerId === custom.id),
      main: (entry) => describeEntry(custom, entry),
    }])),
  }
  const tracker = trackers[type]
  const entries = tracker.entries ?? data[type]

  const groupedByDate = {}
  ;[...entries].sort((a, b) => b.id - a.id).forEach(entry => {
    if (!groupedByDate[entry.date]) {
      groupedByDate[entry.date] = []
    }
    groupedByDate[entry.date].push(entry)
  })

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <h2 className="text-2xl font-semibold text-gray-800">{tracker.label} History</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(trackers).map(([key, { label }]) => (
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
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      dataKey={tracker.dataKey ?? type}
                      label={tracker.label.toLowerCase()}
                      main={tracker.main(entry)}
                      detail={tracker.detail?.(entry)}
                    />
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
