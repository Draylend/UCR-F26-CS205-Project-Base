import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, formatClock, byDateDesc, getTodayFormatted, getTodayInput } from '../utils/helpers'
import NoteInput from '../components/NoteInput'
import EntryRow from '../components/EntryRow'

const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

function NutritionTracker() {
  const { data, addEntry } = useHealthData()
  const { nutritionEntries } = data
  const [date, setDate] = useState(getTodayInput())
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5))
  const [meal, setMeal] = useState('')
  const [calories, setCalories] = useState('')
  const [note, setNote] = useState('')

  const valid = date && time && meal.trim() && calories !== '' && Number(calories) >= 0

  const todayMeals = nutritionEntries.filter(entry => entry.date === getTodayFormatted())
  const todayCalories = todayMeals.reduce((sum, entry) => sum + entry.calories, 0)

  const handleSubmit = () => {
    if (!valid) return

    addEntry('nutritionEntries', {
      id: Date.now(),
      date: formatInputDate(date),
      time,
      meal: meal.trim(),
      calories: Number(calories),
      note: note.trim(),
    })
    setMeal('')
    setCalories('')
    setNote('')
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">
        Nutrition Tracker
      </h2>
      <p className="text-gray-600 mb-4">
        Log what you ate, when you ate it, and its calories.
      </p>

      <div className="mb-4 p-4 bg-indigo-50 rounded-lg">
        <p className="text-sm text-gray-600 mb-1">Today&apos;s intake:</p>
        <p className="text-lg font-semibold text-indigo-700">{todayCalories} kcal</p>
        <p className="text-xs text-gray-500 mt-1">
          {todayMeals.length} {todayMeals.length === 1 ? 'meal' : 'meals'} logged
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <label className="text-sm text-gray-600">
          Date
          <input type="date" value={date} max={getTodayInput()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">
          Time
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">
          Meal (what did you eat?)
          <input
            type="text"
            value={meal}
            onChange={(e) => setMeal(e.target.value)}
            placeholder="e.g. Chicken salad"
            className={inputClass}
          />
        </label>
        <label className="text-sm text-gray-600">
          Calories (kcal)
          <input type="number" min="0" value={calories} onChange={(e) => setCalories(e.target.value)} className={inputClass} />
        </label>
      </div>

      <NoteInput value={note} onChange={setNote} />

      <button
        onClick={handleSubmit}
        disabled={!valid}
        className={`w-full mb-6 py-2 px-4 rounded-lg font-medium transition-colors ${
          valid
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-gray-200 text-gray-500 cursor-not-allowed'
        }`}
      >
        Save meal
      </button>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {nutritionEntries.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No meals logged yet. Log your first meal to get started.
          </p>
        ) : (
          [...nutritionEntries]
            .sort(byDateDesc)
            .map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                dataKey="nutritionEntries"
                label="meal"
                main={`${entry.meal} – ${entry.calories} kcal`}
                detail={`${entry.date} at ${formatClock(entry.time)}`}
              />
            ))
        )}
      </div>
    </div>
  )
}

export default NutritionTracker
