import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays } from '../utils/helpers'

function ExerciseWeeklyGraph() {
  const { exerciseEntries } = useHealthData().data

  const weeklyData = useMemo(() => {
    return getLastNDays(7).map(({ dateStr, dayName }) => {
      const total = exerciseEntries
        .filter(entry => entry.date === dateStr)
        .reduce((sum, entry) => sum + entry.calories, 0)

      return { day: dayName, calories: total }
    })
  }, [exerciseEntries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Last 7 Days - Calories Burned</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={weeklyData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="calories" fill="#f97316" name="Calories burned (kcal)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default ExerciseWeeklyGraph
