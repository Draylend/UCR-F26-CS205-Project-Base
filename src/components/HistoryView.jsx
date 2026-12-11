import TrackerName from './TrackerName'
import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import EntryRow from './EntryRow'
import { describeEntry } from '../utils/trackers'
import { byCreatedDesc } from '../utils/helpers'

// With a handful of trackers, one button each; past that the buttons would fill the screen, so use a list instead
const MAX_BUTTONS = 6
// A long history is shown a month at a time
const DAYS_PER_PAGE = 30

function HistoryView() {
  const { data } = useHealthData()
  const [selectedId, setSelectedId] = useState(data.trackers[0]?.id)
  const [shownDays, setShownDays] = useState(DAYS_PER_PAGE)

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

  const days = Object.entries(groupedByDate).sort((a, b) => new Date(b[0]) - new Date(a[0]))

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <h2 className="text-2xl font-semibold text-gray-800"><TrackerName tracker={tracker} /> History</h2>
        {data.trackers.length > MAX_BUTTONS ? (
          <select
            aria-label="Choose tracker"
            value={tracker.id}
            onChange={(e) => { setSelectedId(data.trackers.find((t) => String(t.id) === e.target.value)?.id); setShownDays(DAYS_PER_PAGE) }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-gray-800 sm:min-w-[14rem]"
          >
            {data.trackers.map((t) => <option key={t.id} value={String(t.id)}>{t.icon ? `${t.icon} ` : ''}{t.name}</option>)}
          </select>
        ) : (
        <div className="flex flex-wrap gap-2">
          {data.trackers.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSelectedId(t.id); setShownDays(DAYS_PER_PAGE) }}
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
        )}
      </div>

      {Object.keys(groupedByDate).length === 0 ? (
        <p className="text-gray-500 text-center py-8">
          No history yet. Start logging your {tracker.name.toLowerCase()} to see it here.
        </p>
      ) : (
        <div className="space-y-6">
          {days.slice(0, shownDays).map(([date, dayEntries]) => (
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
          {days.length > shownDays && (
            <button
              onClick={() => setShownDays(shownDays + DAYS_PER_PAGE)}
              className="w-full py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium"
            >
              Show older ({days.length - shownDays} more {days.length - shownDays === 1 ? 'day' : 'days'})
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default HistoryView
