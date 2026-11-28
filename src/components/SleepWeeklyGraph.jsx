import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays } from '../utils/helpers'

function SleepWeeklyGraph() {
  const { sleepEntries } = useHealthData().data

  const weeklyData = useMemo(() => {
    return getLastNDays(7).map(({ dateStr, dayName }) => {
      const total = sleepEntries
        .filter(entry => entry.date === dateStr)
        .reduce((sum, entry) => sum + entry.hours, 0)

      return { day: dayName, hours: Number(total.toFixed(2)) }
    })
  }, [sleepEntries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Last 7 Days – Hours Slept</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={weeklyData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis domain={[0, 12]} ticks={[0, 2, 4, 6, 8, 10, 12]} />
          <Tooltip />
          <ReferenceLine y={8} stroke="#9ca3af" strokeDasharray="4 4" label={{ value: '8 hr goal', position: 'insideTopRight', fontSize: 12 }} />
          <Bar dataKey="hours" fill="#0ea5e9" name="Hours slept" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default SleepWeeklyGraph
