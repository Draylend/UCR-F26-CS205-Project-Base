import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { getGraph } from '../utils/customTrackers'

function CustomTrackerGraph({ tracker }) {
  const { customEntries } = useHealthData().data
  const { points, what, days, whole } = useMemo(() => getGraph(tracker, customEntries), [tracker, customEntries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-semibold text-gray-800">Last {days} Days – {tracker.name}</h3>
      <p className="text-sm text-gray-500 mb-4">{what}</p>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={points}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" interval={days === 30 ? 'equidistantPreserveStart' : 0} />
          <YAxis allowDecimals={!whole} />
          <Tooltip />
          <Bar dataKey="value" fill="#14b8a6" name={what} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default CustomTrackerGraph
