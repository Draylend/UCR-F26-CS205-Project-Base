import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { formatInputDate, byDateDesc, getTodayInput } from '../utils/helpers'
import { describeEntry, initialValues, withDurations } from '../utils/trackers'
import { newId } from '../utils/ids'
import NoteInput from '../components/NoteInput'
import EntryRow from '../components/EntryRow'
import TrackerEditor from '../components/TrackerEditor'
import AnalyticsPanel from '../components/analytics/AnalyticsPanel'
import TrackerName from '../components/TrackerName'
import { kindOf } from '../utils/units'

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

  const whole = field.type === 'number' && kindOf(field) === 'count'
  return (
    <input
      type={field.type}
      step={field.type === 'number' ? (whole ? 1 : 'any') : undefined}
      min={field.type === 'number' && !field.allowNegative ? 0 : undefined}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      className={inputClass}
    />
  )
}

function Tracker({ tracker, onDeleted }) {
  const { data, addTrackerEntry } = useHealthData()
  const entries = data.entries.filter(entry => entry.trackerId === tracker.id)
  const [editing, setEditing] = useState(false)
  const [date, setDate] = useState(getTodayInput())
  const [values, setValues] = useState(() => initialValues(tracker))
  const [note, setNote] = useState('')

  if (editing) {
    return (
      <TrackerEditor
        tracker={tracker}
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
        onDeleted={onDeleted}
      />
    )
  }

  // Durations are worked out from their two Time fields, so they are never typed
  const computed = withDurations(tracker, values)
  const typed = (field) => field.type !== 'duration'
  const emptyBox = (field) => field.type !== 'checkbox' && String(values[field.id] ?? '').trim() === ''
  const durationFields = tracker.fields.filter(field => field.type === 'duration')
  const zeroDuration = durationFields.some(field => computed[field.id] === 0)
  const negative = tracker.fields.some(field => field.type === 'number' && !field.allowNegative && Number(values[field.id]) < 0)
  const fraction = tracker.fields.some(field => field.type === 'number' && kindOf(field) === 'count' && values[field.id] !== undefined && values[field.id] !== '' && !Number.isInteger(Number(values[field.id])))
  const valid = date && !zeroDuration && !negative && !fraction && tracker.fields.every(field => !field.required || !typed(field) || !emptyBox(field))

  const handleSubmit = () => {
    if (!valid) return

    const entryValues = {}
    tracker.fields.filter(typed).forEach((field) => {
      const value = values[field.id]
      if (field.type === 'checkbox') {
        entryValues[field.id] = Boolean(value)
      } else if (String(value ?? '').trim() !== '') {
        entryValues[field.id] = ['number', 'dropdown', 'scale'].includes(field.type) ? Number(value) : String(value).trim()
      }
    })

    addTrackerEntry({
      id: newId(),
      createdAt: new Date().toISOString(),
      trackerId: tracker.id,
      date: formatInputDate(date),
      values: withDurations(tracker, entryValues),
      note: note.trim(),
    })
    setValues(initialValues(tracker))
    setNote('')
  }

  return (
    <div className="space-y-6">
      <div className="lg:max-w-3xl">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex justify-between items-start gap-3 mb-4">
            <h2 className="text-2xl font-semibold text-gray-800"><TrackerName tracker={tracker} /></h2>
            <button
              onClick={() => setEditing(true)}
              className="text-sm font-medium px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Edit tracker
            </button>
          </div>
          <p className="text-gray-600 mb-4">
            {tracker.description ?? 'Log an entry.'} Fields marked * are required.
            {tracker.oncePerDay && ' One entry per day: logging again replaces the earlier one.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <label className="text-sm text-gray-600">
              {tracker.dateLabel || 'Date'}
              <input type="date" value={date} max={getTodayInput()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </label>
            {tracker.fields.map((field) => {
              if (field.type === 'duration') {
                return (
                  <p key={field.id} className="text-sm text-gray-600 self-end pb-1">
                    {field.label}: <strong>{computed[field.id] === undefined ? '—' : `${computed[field.id]} hrs`}</strong>
                  </p>
                )
              }
              // Scale buttons can't sit in a <label>: clicking the label text would press the first button
              const Wrapper = field.type === 'scale' ? 'div' : 'label'
              return (
                <Wrapper key={field.id} className={`text-sm text-gray-600 ${field.type === 'scale' ? 'sm:col-span-2' : ''}`}>
                  {field.label}{field.unit && ` (${field.unit})`}{field.required && ' *'}
                  <FieldInput field={field} value={values[field.id]} onChange={(value) => setValues({ ...values, [field.id]: value })} />
                </Wrapper>
              )
            })}
          </div>
          {zeroDuration && <p className="text-sm text-amber-700 mb-4">The two times must be different.</p>}
          {fraction && <p className="text-sm text-amber-700 mb-4">Use whole numbers for a count.</p>}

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
                    label={tracker.name.toLowerCase()}
                    main={describeEntry(tracker, entry)}
                    detail={entry.date}
                  />
                ))
            )}
          </div>
        </div>
      </div>

      <AnalyticsPanel tracker={tracker} />
    </div>
  )
}

export default Tracker
