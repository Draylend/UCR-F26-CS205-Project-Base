import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays } from '../utils/helpers'

function NutritionWeeklyGraph() {
  const { nutritionEntries } = useHealthData().data

  const weeklyData = useMemo(() => {
    return getLastNDays(7).map(({ dateStr, dayName }) => {
      const total = nutritionEntries
        .filter(entry => entry.date === dateStr)
        .reduce((sum, entry) => sum + entry.calories, 0)

      return { day: dayName, calories: total }
    })
  }, [nutritionEntries])

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Last 7 Days – Calories Eaten</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={weeklyData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="calories" fill="#22c55e" name="Calories eaten (kcal)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default NutritionWeeklyGraph
