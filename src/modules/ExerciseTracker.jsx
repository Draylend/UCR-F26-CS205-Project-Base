import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, byDateDesc, getTodayInput } from '../utils/helpers'
import NoteInput from '../components/NoteInput'
import EntryRow from '../components/EntryRow'

const WORKOUT_TYPES = ['Running', 'Walking', 'Cycling', 'Swimming', 'Strength training', 'Yoga', 'HIIT']
const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

function ExerciseTracker() {
  const { data, addEntry } = useHealthData()
  const { exerciseEntries } = data
  const [date, setDate] = useState(getTodayInput())
  const [type, setType] = useState('')
  const [duration, setDuration] = useState('')
  const [calories, setCalories] = useState('')
  const [note, setNote] = useState('')

  const valid = date && type.trim() && Number(duration) > 0 && calories !== '' && Number(calories) >= 0

  const handleSubmit = () => {
    if (!valid) return

    addEntry('exerciseEntries', {
      id: Date.now(),
      date: formatInputDate(date),
      type: type.trim(),
      duration: Number(duration),
      calories: Number(calories),
      note: note.trim(),
    })
    setType('')
    setDuration('')
    setCalories('')
    setNote('')
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">
        Exercise Tracker
      </h2>
      <p className="text-gray-600 mb-4">
        Log a workout with its type, duration, and calories burned.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <label className="text-sm text-gray-600">
          Date
          <input type="date" value={date} max={getTodayInput()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">
          Workout type
          <input
            type="text"
            list="workout-types"
            value={type}
            onChange={(e) => setType(e.target.value)}
            placeholder="e.g. Running"
            className={inputClass}
          />
          <datalist id="workout-types">
            {WORKOUT_TYPES.map((workout) => (
              <option key={workout} value={workout} />
            ))}
          </datalist>
        </label>
        <label className="text-sm text-gray-600">
          Duration (minutes)
          <input type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">
          Calories burned (kcal)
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
        Save workout
      </button>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {exerciseEntries.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No workouts logged yet. Log your first workout to get started.
          </p>
        ) : (
          [...exerciseEntries]
            .sort(byDateDesc)
            .map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                dataKey="exerciseEntries"
                label="workout"
                main={`${entry.type} – ${entry.duration} min`}
                detail={`${entry.calories} kcal • ${entry.date}`}
              />
            ))
        )}
      </div>
    </div>
  )
}

export default ExerciseTracker
