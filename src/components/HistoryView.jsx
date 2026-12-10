import TrackerName from './TrackerName'
import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import EntryRow from './EntryRow'
import { describeEntry } from '../utils/trackers'
import { byCreatedDesc } from '../utils/helpers'

function HistoryView() {
  const { data } = useHealthData()
  const [selectedId, setSelectedId] = useState(data.trackers[0]?.id)

  if (data.trackers.length === 0) {
    return <div className="bg-white rounded-lg shadow-lg p-6 text-gray-600">No trackers yet, so there is no history.</div>
  }

  // The selected tracker may have been deleted since, so fall back to the first one
  const tracker = data.trackers.find((t) => t.id === selectedId) ?? data.trackers[0]
  const entries = data.entries.filter((entry) => entry.trackerId === tracker.id)

  const groupedByDate = {}
  ;[...entries].sort(byCreatedDesc).forEach(entry => {
    if (!groupedByDate[entry.date]) {
      groupedByDate[entry.date] = []
    }
    groupedByDate[entry.date].push(entry)
  })

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <h2 className="text-2xl font-semibold text-gray-800"><TrackerName tracker={tracker} /> History</h2>
        <div className="flex flex-wrap gap-2">
          {data.trackers.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`px-3 py-1 rounded-lg text-sm font-medium border transition-colors ${
                tracker.id === t.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
            >
              <TrackerName tracker={t} />
            </button>
          ))}
        </div>
      </div>

      {Object.keys(groupedByDate).length === 0 ? (
        <p className="text-gray-500 text-center py-8">
          No history yet. Start logging your {tracker.name.toLowerCase()} to see it here.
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
                      label={tracker.name.toLowerCase()}
                      main={describeEntry(tracker, entry)}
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
