import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, byDateDesc, getTodayInput } from '../utils/helpers'
import { describeEntry } from '../utils/customTrackers'
import NoteInput from '../components/NoteInput'
import EntryRow from '../components/EntryRow'
import CustomTrackerEditor from '../components/CustomTrackerEditor'
import CustomTrackerGraph from '../components/CustomTrackerGraph'
import AnalyticsPanel from '../components/analytics/AnalyticsPanel'

const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

function FieldInput({ field, value, onChange }) {
  if (field.type === 'dropdown') {
    return (
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">Select...</option>
        {field.options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
    )
  }

  if (field.type === 'scale') {
    return (
      <div className="mt-1 flex flex-wrap gap-1">
        {field.options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(value === option.id ? undefined : option.id)}
            className={`flex-1 min-w-[3.5rem] py-2 rounded-lg font-semibold border transition-colors ${
              value === option.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-gray-50 text-gray-800 border-gray-300 hover:bg-gray-100'
            }`}
          >
            <div className="text-lg">{option.id}</div>
            <div className={`text-xs mt-1 ${value === option.id ? 'text-white' : 'text-gray-600'}`}>{option.label}</div>
          </button>
        ))}
      </div>
    )
  }

  if (field.type === 'checkbox') {
    return (
      <span className="mt-1 flex items-center gap-2 py-1">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        Yes
      </span>
    )
  }

  return (
    <input
      type={field.type}
      step={field.type === 'number' ? 'any' : undefined}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      className={inputClass}
    />
  )
}

function CustomTracker({ tracker, onDeleted }) {
  const { data, addEntry } = useHealthData()
  const entries = data.customEntries.filter(entry => entry.trackerId === tracker.id)
  const [editing, setEditing] = useState(false)
  const [date, setDate] = useState(getTodayInput())
  const [values, setValues] = useState({})
  const [note, setNote] = useState('')

  if (editing) {
    return (
      <CustomTrackerEditor
        tracker={tracker}
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
        onDeleted={onDeleted}
      />
    )
  }

  const valid = date && tracker.fields.every(field => !field.required || String(values[field.id] ?? '').trim() !== '')

  const handleSubmit = () => {
    if (!valid) return

    const entryValues = {}
    tracker.fields.forEach((field) => {
      const value = values[field.id]
      if (field.type === 'checkbox') {
        entryValues[field.id] = Boolean(value)
      } else if (String(value ?? '').trim() !== '') {
        entryValues[field.id] = ['number', 'dropdown', 'scale'].includes(field.type) ? Number(value) : String(value).trim()
      }
    })

    addEntry('customEntries', {
      id: Date.now(),
      trackerId: tracker.id,
      date: formatInputDate(date),
      values: entryValues,
      note: note.trim(),
    })
    setValues({})
    setNote('')
  }

  return (
    <div className="space-y-6">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex justify-between items-start gap-3 mb-4">
          <h2 className="text-2xl font-semibold text-gray-800">{tracker.name}</h2>
          <button
            onClick={() => setEditing(true)}
            className="text-sm font-medium px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            Edit tracker
          </button>
        </div>
        <p className="text-gray-600 mb-4">Log an entry. Fields marked * are required.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <label className="text-sm text-gray-600">
            Date
            <input type="date" value={date} max={getTodayInput()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
          {tracker.fields.map((field) => {
            // Scale buttons can't sit in a <label>: clicking the label text would press the first button
            const Wrapper = field.type === 'scale' ? 'div' : 'label'
            return (
              <Wrapper key={field.id} className={`text-sm text-gray-600 ${field.type === 'scale' ? 'sm:col-span-2' : ''}`}>
                {field.label}{field.required && ' *'}
                <FieldInput field={field} value={values[field.id]} onChange={(value) => setValues({ ...values, [field.id]: value })} />
              </Wrapper>
            )
          })}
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
          Save entry
        </button>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {entries.length === 0 ? (
            <p className="text-gray-500 text-center py-4">
              No entries yet. Log your first one to get started.
            </p>
          ) : (
            [...entries]
              .sort(byDateDesc)
              .map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  dataKey="customEntries"
                  label={tracker.name.toLowerCase()}
                  main={describeEntry(tracker, entry)}
                  detail={entry.date}
                />
              ))
          )}
        </div>
      </div>

      <CustomTrackerGraph tracker={tracker} />
    </div>
    <AnalyticsPanel trackerKey={`custom-${tracker.id}`} tracker={tracker} />
    </div>
  )
}

export default CustomTracker
