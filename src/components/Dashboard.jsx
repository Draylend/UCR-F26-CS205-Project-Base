import { useHealthData } from '../context/HealthDataContext'
import { byDateDesc } from '../utils/helpers'
import { getGraph } from '../utils/trackers'
import TrackerGraph from './TrackerGraph'
import TrackerName from './TrackerName'
import { trackerColor } from '../utils/appearance'

function SummaryCard({ title, value, detail, color }) {
  return (
    <div className="bg-white rounded-lg shadow-lg p-4 border-t-4" style={{ borderTopColor: color }}>
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-semibold text-indigo-700 mt-1">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{detail}</p>
    </div>
  )
}

// A simple overview of every tracker. It will become customizable later.
function Dashboard() {
  const { trackers, entries } = useHealthData().data

  if (trackers.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6 text-gray-600">
        No trackers yet. Use the + button to create one.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {trackers.map((tracker) => {
          const { summary, what, days } = getGraph(tracker, entries)
          const last = entries.filter((entry) => entry.trackerId === tracker.id).sort(byDateDesc)[0]
          return (
            <SummaryCard
              key={tracker.id}
              title={<TrackerName tracker={tracker} />}
              color={trackerColor(tracker)}
              value={summary}
              detail={`${what} • last ${days} days • ${last ? `last logged ${last.date}` : 'nothing logged yet'}`}
            />
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {trackers.map((tracker) => (
          <TrackerGraph key={tracker.id} tracker={tracker} />
        ))}
      </div>
    </div>
  )
}

export default Dashboard
