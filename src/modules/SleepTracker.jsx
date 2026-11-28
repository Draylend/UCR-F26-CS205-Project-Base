import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, formatClock, byDateDesc } from '../utils/helpers'
import { SLEEP_QUALITY_LABELS } from '../utils/labels'

const todayInput = () => new Date().toLocaleDateString('en-CA')

function SleepTracker() {
  const { data, addEntry, deleteEntry } = useHealthData()
  const { sleepEntries } = data
  const [wakeDate, setWakeDate] = useState(todayInput())
  const [bedtime, setBedtime] = useState('23:00')
  const [wakeTime, setWakeTime] = useState('07:00')
  const [quality, setQuality] = useState(null)

  // Hours between two "HH:MM" times, handling sleep that crosses midnight
  const [bh, bm] = bedtime.split(':').map(Number)
  const [wh, wm] = wakeTime.split(':').map(Number)
  let minutes = (wh * 60 + wm) - (bh * 60 + bm)
  if (minutes < 0) minutes += 24 * 60
  const sleepHours = Number((minutes / 60).toFixed(2))

  const hours = bedtime && wakeTime ? sleepHours : 0
  const valid = wakeDate && bedtime && wakeTime && bedtime !== wakeTime && quality

  const handleSubmit = () => {
    if (!valid) return

    addEntry('sleepEntries', {
      id: Date.now(),
      date: formatInputDate(wakeDate),
      bedtime,
      wakeTime,
      hours,
      quality,
    })
    setQuality(null)
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">
        Sleep Tracker
      </h2>
      <p className="text-gray-600 mb-4">
        Log when you fell asleep and woke up, then rate how well you slept.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <label className="text-sm text-gray-600">
          Woke up on
          <input
            type="date"
            value={wakeDate}
            max={todayInput()}
            onChange={(e) => setWakeDate(e.target.value)}
            className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </label>
        <label className="text-sm text-gray-600">
          Fell asleep
          <input
            type="time"
            value={bedtime}
            onChange={(e) => setBedtime(e.target.value)}
            className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </label>
        <label className="text-sm text-gray-600">
          Woke up
          <input
            type="time"
            value={wakeTime}
            onChange={(e) => setWakeTime(e.target.value)}
            className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </label>
      </div>

      <p className="text-sm text-gray-600 mb-4">
        Total sleep: <strong>{hours} hrs</strong>
      </p>

      <div className="flex justify-between mb-6 space-x-2">
        {[1, 2, 3, 4, 5].map((q) => (
          <button
            key={q}
            onClick={() => setQuality(q)}
            className={`flex-1 py-3 rounded-lg font-semibold border transition-colors ${
              quality === q
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-gray-50 text-gray-800 border-gray-300 hover:bg-gray-100'
            }`}
          >
            <div className="text-lg">{q}</div>
            <div className={`text-xs mt-1 ${quality === q ? 'text-white' : 'text-gray-600'}`}>
              {SLEEP_QUALITY_LABELS[q]}
            </div>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={!valid}
        className={`w-full mb-6 py-2 px-4 rounded-lg font-medium transition-colors ${
          valid
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-gray-200 text-gray-500 cursor-not-allowed'
        }`}
      >
        Save sleep
      </button>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {sleepEntries.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No sleep logged yet. Enter last night&apos;s sleep to get started.
          </p>
        ) : (
          [...sleepEntries]
            .sort(byDateDesc)
            .map((entry) => (
              <div
                key={entry.id}
                className="flex justify-between items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div>
                  <span className="font-medium text-gray-800">
                    {entry.hours} hrs – {SLEEP_QUALITY_LABELS[entry.quality]}
                  </span>
                  <span className="text-gray-500 text-sm ml-2">
                    • {entry.date} ({formatClock(entry.bedtime)}–{formatClock(entry.wakeTime)})
                  </span>
                </div>
                <button
                  onClick={() => {
                    if (window.confirm('Delete this sleep entry?')) {
                      deleteEntry('sleepEntries', entry.id)
                    }
                  }}
                  className="text-red-500 hover:text-red-700 font-medium text-sm px-2 py-1 rounded hover:bg-red-50 transition-colors"
                  title="Delete this entry"
                >
                  Delete
                </button>
              </div>
            ))
        )}
      </div>
    </div>
  )
}

export default SleepTracker
