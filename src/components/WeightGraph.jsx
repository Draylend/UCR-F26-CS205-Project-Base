import { useMemo } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays } from '../utils/helpers'

function WeightGraph() {
  const { weightEntries } = useHealthData().data

  const weightData = useMemo(() => {
    return getLastNDays(30).map(({ dateStr }) => ({
      day: dateStr.slice(0, -5),
      weight: weightEntries.filter(entry => entry.date === dateStr).at(-1)?.weight ?? null,
    }))
  }, [weightEntries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Last 30 Days – Weight (lbs)</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={weightData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" interval="equidistantPreserveStart" />
          <YAxis domain={[(min) => Math.floor(min - 2), (max) => Math.ceil(max + 2)]} />
          <Tooltip />
          <Line type="monotone" dataKey="weight" stroke="#a855f7" strokeWidth={2} connectNulls name="Weight (lbs)" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default WeightGraph
