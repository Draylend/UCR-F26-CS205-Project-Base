import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, byDateDesc, getTodayInput } from '../utils/helpers'
import NoteInput from '../components/NoteInput'
import EntryRow from '../components/EntryRow'

const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

function WeightTracker() {
  const { data, addEntry } = useHealthData()
  const { weightEntries } = data
  const [date, setDate] = useState(getTodayInput())
  const [weight, setWeight] = useState('')
  const [note, setNote] = useState('')

  const valid = date && Number(weight) > 0

  const handleSubmit = () => {
    if (!valid) return

    addEntry('weightEntries', {
      id: Date.now(),
      date: formatInputDate(date),
      weight: Number(weight),
      note: note.trim(),
    })
    setWeight('')
    setNote('')
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">
        Daily Weight
      </h2>
      <p className="text-gray-600 mb-4">
        Log your weigh-in. You don&apos;t need a workout to record your weight.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <label className="text-sm text-gray-600">
          Date
          <input type="date" value={date} max={getTodayInput()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">
          Weight (lbs)
          <input type="number" min="0" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass} />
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
        Save weight
      </button>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {weightEntries.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No weight logged yet. Enter today&apos;s weight to get started.
          </p>
        ) : (
          [...weightEntries]
            .sort(byDateDesc)
            .map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                dataKey="weightEntries"
                label="weight"
                main={`${entry.weight} lbs`}
                detail={entry.date}
              />
            ))
        )}
      </div>
    </div>
  )
}

export default WeightTracker
