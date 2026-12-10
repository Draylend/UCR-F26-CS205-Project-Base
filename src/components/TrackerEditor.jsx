import { useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { useAuth } from '../context/AuthContext'
import { FIELD_TYPES, DEFAULT_GRAPH } from '../utils/trackers'
import { SECTIONS, analyticsOf, fieldDaily } from '../utils/variables'
import { newId } from '../utils/ids'
import { KINDS, KIND_IDS, hasUnitList, defaultUnit, kindOf, canonicalUnit } from '../utils/units'
import { EMOJIS, TRACKER_COLORS, isColor } from '../utils/appearance'
import { MOOD_LABELS, SLEEP_QUALITY_LABELS, AGREEMENT_LABELS, SATISFACTION_LABELS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from '../utils/labels'

const RESERVED_NAMES = ['dashboard', 'history', 'data management']
const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'
const linkButton = 'text-sm font-medium px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0'

const nextId = (items) => Math.max(0, ...items.map(item => item.id)) + 1
const blankField = (fields) => ({ id: nextId(fields), label: '', type: 'number', required: true, options: [], daily: 'sum' })

const SCALE_PRESETS = { 'Mood': MOOD_LABELS, 'Quality': SLEEP_QUALITY_LABELS, 'Agreement': AGREEMENT_LABELS, 'Satisfaction': SATISFACTION_LABELS, 'Frequency': FREQUENCY_LABELS, 'Difficulty': DIFFICULTY_LABELS }
const hasOptions = (field) => field.type === 'dropdown' || field.type === 'scale'
// A scale's options are its numbers (min to max); a number keeps its name if it already had one
const scaleOptions = (min, max, existing) =>
  Array.from({ length: max - min + 1 }, (_, i) => ({ id: min + i, label: existing.find(o => o.id === min + i)?.label ?? '' }))

// Only keep the settings that belong to the field's type
function cleanField(field) {
  const { unit, kind, allowNegative, default: startsAs, from, to, ...rest } = field
  const numberKind = field.type === 'number' ? kindOf(field) : undefined
  const cleanUnit = numberKind && hasUnitList(numberKind) ? (canonicalUnit(numberKind, unit) ?? defaultUnit(numberKind)) : unit?.trim()
  return {
    ...rest,
    label: field.label.trim(),
    required: field.type === 'checkbox' || field.type === 'duration' ? false : field.required,
    options: hasOptions(field) ? field.options.map(option => ({ ...option, label: option.label.trim() })) : [],
    ...(numberKind ? { kind: numberKind } : {}),
    ...(numberKind && numberKind !== 'count' && cleanUnit ? { unit: cleanUnit } : {}),
    ...(numberKind && numberKind !== 'count' && allowNegative ? { allowNegative: true } : {}),
    ...(field.type === 'time' && startsAs ? { default: startsAs } : {}),
    ...(field.type === 'duration' ? { from, to } : {}),
  }
}

// tracker = existing tracker to edit, or null to create a new one
function TrackerEditor({ tracker, onDone, onCancel, onDeleted }) {
  const { data, saveTracker, deleteTracker, changeFieldUnit } = useHealthData()
  const { user } = useAuth()
  const system = user?.user_metadata?.units ?? 'imperial'
  const entries = tracker ? data.entries.filter(entry => entry.trackerId === tracker.id) : []
  const [name, setName] = useState(tracker?.name ?? '')
  const [icon, setIcon] = useState(tracker?.icon ?? '')
  const [color, setColor] = useState(tracker?.color ?? '')
  const [showEmojis, setShowEmojis] = useState(false)
  const [dragFrom, setDragFrom] = useState(null)
  const [dateLabel, setDateLabel] = useState(tracker?.dateLabel ?? '')
  const [oncePerDay, setOncePerDay] = useState(Boolean(tracker?.oncePerDay))
  const [fields, setFields] = useState(tracker?.fields ?? [blankField([])])
  // The Analytics panel draws the tracker's charts now. This summary setting is only kept for the dashboard's tracker graphs.
  const graph = tracker?.graph ?? DEFAULT_GRAPH
  const [analytics, setAnalytics] = useState(analyticsOf(tracker ?? {}))

  // How many saved entries rely on a field / dropdown option (these are locked against deletion)
  const fieldUses = (fieldId) => entries.filter(entry => entry.values[fieldId] !== undefined).length
  const optionUses = (fieldId, optionId) => entries.filter(entry => entry.values[fieldId] === optionId).length
  const usedNumbers = (field) => field.options.map(option => option.id).filter(id => optionUses(field.id, id) > 0)

  const plottable = fields.filter(field => ['number', 'scale', 'checkbox', 'duration'].includes(field.type))
  const timeFields = fields.filter(field => field.type === 'time')
  // A duration is worked out from two Time fields, so those can't be removed while it uses them
  const usedByDuration = (field) => fields.some(f => f.type === 'duration' && (f.from === field.id || f.to === field.id))
  const source = plottable.some(field => field.id === graph.source) ? graph.source : 'count'

  const updateField = (id, changes) => setFields(fs => fs.map(field => (field.id === id ? { ...field, ...changes } : field)))

  // Fields keep their ids when moved, so recorded entries still line up
  const moveField = (from, to) => setFields(fs => {
    if (to < 0 || to >= fs.length || from === to) return fs
    const next = [...fs]
    next.splice(to, 0, next.splice(from, 1)[0])
    return next
  })

  // Picking a type of number sets a sensible unit for it
  const changeKind = (field, kind) => updateField(field.id, {
    kind,
    unit: hasUnitList(kind) ? defaultUnit(kind, system) : '',
    ...(kind === 'count' ? { allowNegative: false } : {}),
  })

  const changeType = (field, type) => {
    let options = field.options
    if (type === 'scale') options = scaleOptions(1, 5, [])
    else if (field.type === 'scale') options = []
    const times = fields.filter(f => f.type === 'time')
    updateField(field.id, {
      type, options, daily: type === 'scale' ? 'avg' : 'sum',
      ...(type === 'number' && !field.kind ? { kind: 'other' } : {}),
      ...(type === 'duration' ? { from: times[0]?.id, to: times[1]?.id, required: false } : {}),
    })
  }
  const setRange = (field, min, max) => updateField(field.id, { options: scaleOptions(min, max, field.options) })
  const applyPreset = (field, name) => updateField(field.id, {
    options: field.options.map(option => ({ ...option, label: SCALE_PRESETS[name][option.id] ?? option.label })),
  })

  const labels = fields.map(field => field.label.trim().toLowerCase())
  const dropdowns = fields.filter(field => field.type === 'dropdown')
  const choices = fields.filter(hasOptions)
  const error = [
    [!name.trim(), 'Give your tracker a name.'],
    [RESERVED_NAMES.includes(name.trim().toLowerCase()), 'That name is used by a built-in tab. Pick another.'],
    [data.trackers.some(t => t.id !== tracker?.id && t.name.toLowerCase() === name.trim().toLowerCase()), 'Another tracker already has that name.'],
    [icon.length > 16, 'The icon is too long. Pick one emoji.'],
    [fields.length === 0, 'Add at least one field.'],
    [labels.includes(''), 'Every field needs a name.'],
    [new Set(labels).size < labels.length, 'Field names must be unique.'],
    [dropdowns.some(field => field.options.length === 0), 'Dropdown fields need at least one option.'],
    [choices.some(field => field.options.some(option => !option.label.trim())), "Dropdown options and scale names can't be blank."],
    [fields.some(field => field.type === 'duration' && (field.from === undefined || field.to === undefined || field.from === field.to || !timeFields.some(f => f.id === field.from) || !timeFields.some(f => f.id === field.to))), 'A duration needs two different Time fields to measure between. Add them first.'],
    [choices.some(field => new Set(field.options.map(option => option.label.trim().toLowerCase())).size < field.options.length), 'Dropdown options and scale names must be unique.'],
  ].find(([failed]) => failed)?.[1]

  const handleSave = () => {
    if (error) return

    // A changed unit also converts what was already recorded in it (after asking)
    const conversions = tracker ? fields.flatMap((field) => {
      const before = tracker.fields.find(f => f.id === field.id)
      if (!before || field.type !== 'number' || before.type !== 'number') return []
      const kind = kindOf(before)
      const from = canonicalUnit(kind, before.unit)
      const to = canonicalUnit(kindOf(field), field.unit)
      return kind === kindOf(field) && from && to && from !== to && fieldUses(field.id) > 0 ? [{ field, kind, from, to }] : []
    }) : []
    if (conversions.length > 0) {
      const lines = conversions.map(({ field, from, to }) => `${field.label}: ${from} to ${to} (${fieldUses(field.id)} values)`).join('\n')
      if (!window.confirm(`Convert recorded values to the new unit?\n\n${lines}\n\nValues are rounded to a few decimals, and goals on these fields convert too.`)) return
      conversions.forEach(({ field, kind, from, to }) => changeFieldUnit(tracker.id, field.id, kind, from, to))
    }

    const saved = {
      ...tracker, // keeps what this screen doesn't edit, like which starter tracker it was
      id: tracker?.id ?? newId(),
      createdAt: tracker?.createdAt ?? new Date().toISOString(),
      name: name.trim(),
      icon: icon.trim() || undefined,
      color: isColor(color) ? color : undefined,
      dateLabel: dateLabel.trim() || undefined,
      oncePerDay,
      fields: fields.map(cleanField),
      graph: { ...graph, source },
      analytics,
    }

    saveTracker(saved)
    onDone(saved.id)
  }

  const handleDelete = () => {
    const count = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`
    if (window.confirm(`Delete "${tracker.name}" and its ${count}? This cannot be undone.`)) {
      deleteTracker(tracker.id)
      onDeleted()
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 lg:max-w-3xl">
      <h2 className="text-2xl font-semibold text-gray-800 mb-2">
        {tracker ? 'Edit Tracker' : 'New Tracker'}
      </h2>
      <p className="text-gray-600 mb-4">
        {tracker
          ? 'Fields and dropdown options that already have entries are locked against deletion, and a field with entries keeps its input type.'
          : 'Track anything you like, such as water or medication. Add the fields you want to record each time.'}
      </p>

      <label className="block text-sm text-gray-600 mb-6">
        Tracker name
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Water"
          className={inputClass}
        />
      </label>

      <div className="mb-6 space-y-3">
        <div>
          <p className="text-sm text-gray-600">Icon (optional)</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEmojis(!showEmojis)}
              aria-expanded={showEmojis}
              aria-label="Choose an icon"
              className="h-10 w-10 text-xl rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center justify-center"
            >
              {icon || '＋'}
            </button>
            <input
              type="text"
              value={icon}
              maxLength={16}
              onChange={(e) => setIcon(e.target.value)}
              aria-label="Icon text"
              placeholder="Paste any emoji"
              className="w-40 border border-gray-300 rounded-lg px-2 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            {icon && <button type="button" onClick={() => setIcon('')} className={`${linkButton} text-gray-600 hover:bg-gray-100`}>Remove icon</button>}
          </div>
          {showEmojis && (
            <div className="mt-2 flex flex-wrap gap-1 max-w-md border border-gray-200 rounded-lg p-2" role="listbox" aria-label="Icons">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  role="option"
                  aria-selected={icon === emoji}
                  onClick={() => { setIcon(emoji); setShowEmojis(false) }}
                  className={`tap-exempt h-9 w-9 text-xl rounded hover:bg-gray-100 ${icon === emoji ? 'bg-indigo-50 ring-2 ring-indigo-300' : ''}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm text-gray-600">Graph color (optional)</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {TRACKER_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={color.toLowerCase() === swatch}
                onClick={() => setColor(swatch)}
                className={`tap-exempt h-9 w-9 sm:h-7 sm:w-7 rounded-full border-2 ${color.toLowerCase() === swatch ? 'border-gray-800 ring-2 ring-offset-1 ring-gray-400' : 'border-white shadow'}`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom color"
              value={isColor(color) ? color : '#4f46e5'}
              onChange={(e) => setColor(e.target.value)}
              className="h-8 w-10 rounded border border-gray-300 cursor-pointer"
            />
            {color && <button type="button" onClick={() => setColor('')} className={`${linkButton} text-gray-600 hover:bg-gray-100`}>Use theme color</button>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
        <label className="text-sm text-gray-600">
          Name for the date (optional)
          <input type="text" value={dateLabel} onChange={(e) => setDateLabel(e.target.value)} placeholder="e.g. Woke up on" className={inputClass} />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600 sm:self-end sm:pb-1">
          <input type="checkbox" checked={oncePerDay} onChange={(e) => setOncePerDay(e.target.checked)} />
          One entry per day (a new one replaces it)
        </label>
      </div>

      <h3 className="text-lg font-semibold text-gray-800 mb-2">Fields</h3>
      <div className="space-y-3 mb-3">
        {fields.map((field, index) => {
          const uses = fieldUses(field.id)
          return (
            <div
              key={field.id}
              onDragOver={(e) => { if (dragFrom !== null) e.preventDefault() }}
              onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) moveField(dragFrom, index); setDragFrom(null) }}
              className={`border rounded-lg p-3 space-y-3 ${dragFrom !== null && dragFrom !== index ? 'border-dashed border-indigo-300' : 'border-gray-200'}`}
            >
              <div className="flex items-center gap-1 -mb-1">
                <span
                  draggable
                  data-testid={`drag-${index}`}
                  title="Drag to reorder"
                  aria-hidden="true"
                  onDragStart={(e) => { setDragFrom(index); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setDragImage?.(e.currentTarget.parentElement.parentElement, 12, 12) }}
                  onDragEnd={() => setDragFrom(null)}
                  className="cursor-grab select-none px-1 text-gray-400 hover:text-gray-600"
                >
                  ⠿
                </span>
                <span className="text-xs text-gray-500 mr-auto">Field {index + 1}</span>
                <button type="button" onClick={() => moveField(index, index - 1)} disabled={index === 0} aria-label={`Move ${field.label || 'field'} up`} title="Move up"
                  className={`${linkButton} ${index === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}`}>↑</button>
                <button type="button" onClick={() => moveField(index, index + 1)} disabled={index === fields.length - 1} aria-label={`Move ${field.label || 'field'} down`} title="Move down"
                  className={`${linkButton} ${index === fields.length - 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}`}>↓</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-sm text-gray-600">
                  Field name
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => updateField(field.id, { label: e.target.value })}
                    placeholder="e.g. Glasses"
                    className={inputClass}
                  />
                </label>
                <label className="text-sm text-gray-600">
                  Input type
                  <select
                    value={field.type}
                    disabled={uses > 0}
                    onChange={(e) => changeType(field, e.target.value)}
                    className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-500`}
                  >
                    {Object.entries(FIELD_TYPES).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>

              {field.type !== 'checkbox' && field.type !== 'duration' && (
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) => updateField(field.id, { required: e.target.checked })}
                  />
                  Required
                </label>
              )}

              {field.type === 'number' && (() => {
                const kind = kindOf(field)
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-sm text-gray-600">
                      Type of number
                      <select value={kind} disabled={uses > 0} onChange={(e) => changeKind(field, e.target.value)} className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-500`}>
                        {KIND_IDS.map((id) => <option key={id} value={id}>{KINDS[id].label}</option>)}
                      </select>
                    </label>
                    {hasUnitList(kind) && (
                      <label className="text-sm text-gray-600">
                        Unit
                        <select value={canonicalUnit(kind, field.unit) ?? defaultUnit(kind, system)} onChange={(e) => updateField(field.id, { unit: e.target.value })} className={inputClass}>
                          {Object.keys(KINDS[kind].units).map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                        </select>
                        {uses > 0 && <span className="block text-xs text-gray-500 mt-1">Changing the unit converts your {uses} recorded {uses === 1 ? 'value' : 'values'}.</span>}
                      </label>
                    )}
                    {kind === 'other' && (
                      <label className="text-sm text-gray-600">
                        Unit (optional)
                        <input type="text" value={field.unit ?? ''} onChange={(e) => updateField(field.id, { unit: e.target.value })} placeholder="e.g. cups" className={inputClass} />
                      </label>
                    )}
                    {kind !== 'count' && (
                      <label className="flex items-center gap-2 text-sm text-gray-600 sm:self-end sm:pb-1">
                        <input type="checkbox" checked={Boolean(field.allowNegative)} onChange={(e) => updateField(field.id, { allowNegative: e.target.checked })} />
                        Allow negative numbers
                      </label>
                    )}
                  </div>
                )
              })()}

              {field.type === 'time' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-sm text-gray-600">
                    Starts as
                    <select
                      value={field.default === 'now' ? 'now' : field.default ? 'fixed' : ''}
                      onChange={(e) => updateField(field.id, { default: e.target.value === 'now' ? 'now' : e.target.value === 'fixed' ? '12:00' : undefined })}
                      className={inputClass}
                    >
                      <option value="">Blank</option>
                      <option value="now">The current time</option>
                      <option value="fixed">A set time</option>
                    </select>
                  </label>
                  {field.default && field.default !== 'now' && (
                    <label className="text-sm text-gray-600">
                      Time
                      <input type="time" value={field.default} onChange={(e) => updateField(field.id, { default: e.target.value || '12:00' })} className={inputClass} />
                    </label>
                  )}
                </div>
              )}

              {field.type === 'duration' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[['from', 'From this time'], ['to', 'To this time']].map(([key, label]) => (
                    <label key={key} className="text-sm text-gray-600">
                      {label}
                      <select value={field[key] ?? ''} onChange={(e) => updateField(field.id, { [key]: Number(e.target.value) })} className={inputClass}>
                        <option value="" disabled>Choose a Time field...</option>
                        {timeFields.map(f => <option key={f.id} value={f.id}>{f.label || '(unnamed field)'}</option>)}
                      </select>
                    </label>
                  ))}
                  <p className="text-xs text-gray-500 sm:col-span-2">Hours between the two times, worked out for you (a span past midnight counts correctly).</p>
                </div>
              )}

              {(field.type === 'number' || field.type === 'scale' || field.type === 'duration') && (
                <label className="text-sm text-gray-600 block">
                  In analytics, combine several entries in one day by
                  <select value={fieldDaily(field)} onChange={(e) => updateField(field.id, { daily: e.target.value })} className={inputClass}>
                    <option value="sum">Adding them up</option>
                    <option value="avg">Averaging them</option>
                    <option value="last">Using the latest one</option>
                  </select>
                </label>
              )}

              {field.type === 'dropdown' && (
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Dropdown options</p>
                  {field.options.map((option) => {
                    const used = optionUses(field.id, option.id)
                    return (
                      <div key={option.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={option.label}
                          onChange={(e) => updateField(field.id, {
                            options: field.options.map(o => (o.id === option.id ? { ...o, label: e.target.value } : o)),
                          })}
                          placeholder="Option name"
                          className="flex-1 min-w-0 border border-gray-300 rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        />
                        <button
                          onClick={() => updateField(field.id, { options: field.options.filter(o => o.id !== option.id) })}
                          disabled={used > 0}
                          title={used > 0 ? `Used by ${used} ${used === 1 ? 'entry' : 'entries'}, so it can't be removed` : 'Remove this option'}
                          className={`${linkButton} ${used > 0 ? 'text-gray-400 cursor-not-allowed' : 'text-red-500 hover:text-red-700 hover:bg-red-50'}`}
                        >
                          Remove
                        </button>
                      </div>
                    )
                  })}
                  <button
                    onClick={() => updateField(field.id, { options: [...field.options, { id: nextId(field.options), label: '' }] })}
                    className={`${linkButton} text-indigo-600 hover:bg-indigo-50`}
                  >
                    + Add option
                  </button>
                </div>
              )}

              {field.type === 'scale' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="text-sm text-gray-600">
                      Lowest number
                      <select
                        value={field.options[0].id}
                        onChange={(e) => setRange(field, Number(e.target.value), field.options.at(-1).id)}
                        className={inputClass}
                      >
                        {[0, 1].map((n) => (
                          <option key={n} value={n} disabled={usedNumbers(field).some(used => used < n)}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm text-gray-600">
                      Highest number
                      <select
                        value={field.options.at(-1).id}
                        onChange={(e) => setRange(field, field.options[0].id, Number(e.target.value))}
                        className={inputClass}
                      >
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <option key={n} value={n} disabled={n <= field.options[0].id || usedNumbers(field).some(used => used > n)}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm text-gray-600">
                      Fill names from
                      <select value="" onChange={(e) => applyPreset(field, e.target.value)} className={inputClass}>
                        <option value="" disabled>Preset...</option>
                        {Object.keys(SCALE_PRESETS).map((name) => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="text-sm text-gray-600">Name for each number</p>
                  {field.options.map((option) => (
                    <div key={option.id} className="flex items-center gap-2">
                      <span className="w-6 text-center font-semibold text-gray-700">{option.id}</span>
                      <input
                        type="text"
                        value={option.label}
                        onChange={(e) => updateField(field.id, {
                          options: field.options.map(o => (o.id === option.id ? { ...o, label: e.target.value } : o)),
                        })}
                        placeholder="Name"
                        className="flex-1 min-w-0 border border-gray-300 rounded-lg px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-gray-500">
                  {uses > 0 && `${uses} recorded ${uses === 1 ? 'value' : 'values'}: this field can't be removed or change type.`}
                </p>
                <button
                  onClick={() => setFields(fs => fs.filter(f => f.id !== field.id))}
                  disabled={uses > 0 || usedByDuration(field)}
                  title={usedByDuration(field) ? 'A duration field measures between this time and another' : undefined}
                  className={`${linkButton} ${uses > 0 || usedByDuration(field) ? 'text-gray-400 cursor-not-allowed' : 'text-red-500 hover:text-red-700 hover:bg-red-50'}`}
                >
                  Remove field
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <button
        onClick={() => setFields(fs => [...fs, blankField(fs)])}
        className={`${linkButton} text-indigo-600 hover:bg-indigo-50 mb-6`}
      >
        + Add field
      </button>

      <h3 className="text-lg font-semibold text-gray-800 mb-1">Analytics</h3>
      <p className="text-sm text-gray-600 mb-2">Choose which analytics appear on this tracker&apos;s page.</p>
      <div className="space-y-2 mb-6">
        {SECTIONS.map((section) => {
          const blocked = section.id === 'heatmap' && !fields.some(field => field.type === 'scale')
          return (
            <label key={section.id} className={`flex items-start gap-2 text-sm ${blocked ? 'text-gray-400' : 'text-gray-700'}`}>
              <input
                type="checkbox"
                className="mt-1"
                checked={analytics[section.id] && !blocked}
                disabled={blocked}
                onChange={(e) => setAnalytics({ ...analytics, [section.id]: e.target.checked })}
              />
              <span>
                <span className="font-medium">{section.label}</span> – {blocked ? 'Needs a Labeled scale field' : section.hint}
              </span>
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={handleSave}
          disabled={Boolean(error)}
          className={`py-2 px-4 rounded-lg font-medium transition-colors ${
            error ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'
          }`}
        >
          Save tracker
        </button>
        <button onClick={onCancel} className="py-2 px-4 rounded-lg font-medium border border-gray-300 text-gray-700 hover:bg-gray-50">
          Cancel
        </button>
        {tracker && (
          <button onClick={handleDelete} className="py-2 px-4 rounded-lg font-medium text-red-600 hover:bg-red-50 sm:ml-auto">
            Delete tracker
          </button>
        )}
      </div>
      {error && <p className="text-sm text-amber-700 mt-3">{error}</p>}
    </div>
  )
}

export default TrackerEditor
