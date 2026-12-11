import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { useDashboard } from '../context/DashboardContext'
import { getGraph, PERIODS } from '../utils/trackers'
import { trackerColor } from '../utils/appearance'
import TrackerName from './TrackerName'

function TrackerGraph({ tracker }) {
  const { entries } = useHealthData().data
  const { prefs, setPeriod } = useDashboard()
  const period = prefs.periods[tracker.id] ?? 'daily'
  const { points, what, days, whole, title } = useMemo(() => getGraph(tracker, entries, period), [tracker, entries, period])

  return (
    <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-xl font-semibold text-gray-800">{title} – <TrackerName tracker={tracker} /></h3>
        <div role="radiogroup" aria-label={`Graph timeline for ${tracker.name}`} className="inline-flex rounded-lg border border-gray-300 overflow-hidden text-xs">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={period === p.id}
              onClick={() => setPeriod(tracker.id, p.id)}
              className={`px-2.5 py-1.5 font-medium ${period === p.id ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-gray-500 mb-4">{what}</p>
      <div className="h-56 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" interval={period === 'daily' && days === 30 ? 'equidistantPreserveStart' : 0} />
          <YAxis allowDecimals={!whole} />
          <Tooltip />
          <Bar dataKey="value" fill={trackerColor(tracker)} name={what} />
        </BarChart>
      </ResponsiveContainer>
      </div>
    </div>
  )
}

export default TrackerGraph
