import { useState } from 'react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { formatDate, formatInputDate, getDaysBetween, getTodayInput } from '../../utils/helpers'
import { linearFit, mean } from '../../utils/stats'
import { VariableSelect, Stat, inputClass, formatValue, round } from './shared'

const MODES = ['day', 'month', 'year', 'custom']
const MODE_LABELS = { day: 'Today', month: 'Monthly', year: 'Yearly', custom: 'Custom range' }
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

function getRange(mode, anchor, custom) {
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  if (mode === 'day') return { start: startOfDay(anchor), end: startOfDay(anchor) }
  if (mode === 'month') return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) }
  if (mode === 'year') return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) }
  return { start: new Date(formatInputDate(custom.start)), end: new Date(formatInputDate(custom.end)) }
}

// The period right before this one, for the "vs previous" comparison
function getPreviousRange(mode, { start, end }) {
  if (mode === 'day') { const before = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1); return { start: before, end: before } }
  if (mode === 'month') return { start: new Date(start.getFullYear(), start.getMonth() - 1, 1), end: new Date(start.getFullYear(), start.getMonth(), 0) }
  if (mode === 'year') return { start: new Date(start.getFullYear() - 1, 0, 1), end: new Date(start.getFullYear() - 1, 11, 31) }
  const length = getDaysBetween(start, end).length
  const previousEnd = new Date(start)
  previousEnd.setDate(previousEnd.getDate() - 1)
  const previousStart = new Date(previousEnd)
  previousStart.setDate(previousStart.getDate() - (length - 1))
  return { start: previousStart, end: previousEnd }
}

const valuesIn = (variable, { start, end }) =>
  getDaysBetween(start, end).map((day) => variable.values.get(formatDate(day))).filter((value) => value !== undefined)

// Long ranges are summarized so the chart stays readable: days, then weeks, then months
const getBucket = (mode, dayCount) => {
  if (mode === 'month') return 'day'
  if (mode === 'year') return 'month'
  return dayCount <= 62 ? 'day' : dayCount <= 366 ? 'week' : 'month'
}

function buildPoints(variable, { start, end }, bucket) {
  const groups = []
  getDaysBetween(start, end).forEach((day, i) => {
    const key = bucket === 'day' ? i : bucket === 'week' ? Math.floor(i / 7) : day.getFullYear() * 12 + day.getMonth()
    if (groups.at(-1)?.key !== key) {
      const label = bucket === 'month'
        ? day.toLocaleDateString('en-US', { month: 'short', year: start.getFullYear() === end.getFullYear() ? undefined : '2-digit' })
        : `${day.getMonth() + 1}/${day.getDate()}`
      groups.push({ key, label, values: [] })
    }
    const value = variable.values.get(formatDate(day))
    if (value !== undefined) groups.at(-1).values.push(value)
  })

  const points = groups.map((group) => ({ label: group.label, value: group.values.length ? round(mean(group.values)) : null }))

  // Dashed trend line through the points that have data
  const known = points.map((point, i) => [i, point.value]).filter(([, value]) => value !== null)
  if (known.length >= 2) {
    const { slope, intercept } = linearFit(known.map(([i]) => i), known.map(([, value]) => value))
    points.forEach((point, i) => { point.trend = round(intercept + slope * i) })
  }
  return points
}

const arrowButton = 'w-8 h-8 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed'

// Today view: every entry logged on one day, next to that day's combined value
function DayView({ variable, day }) {
  const dateStr = formatDate(day)
  const entries = variable.perEntry.get(dateStr) ?? []
  const dayValue = variable.values.get(dateStr)
  const before = new Date(day)
  before.setDate(before.getDate() - 1)
  const previous = variable.values.get(formatDate(before))
  const change = dayValue !== undefined && previous !== undefined ? dayValue - previous : null

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Stat label="Day's value" value={dayValue === undefined ? '—' : formatValue(variable, dayValue)} />
        <Stat label="Entries" value={entries.length} />
        <Stat label="Previous day" value={previous === undefined ? '—' : formatValue(variable, previous)} />
        <Stat label="vs previous day" value={change === null ? '—' : `${change > 0 ? '+' : ''}${round(change)}`} />
      </div>
      {entries.length === 0 ? (
        <p className="text-gray-500 text-center py-12">No {variable.label} entries on {dateStr}.</p>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={entries.map((entry) => ({ ...entry, value: round(entry.value) }))}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" />
            <YAxis allowDecimals={!variable.scale} ticks={variable.scale ? Array.from({ length: variable.scale.max + 1 }, (_, i) => i) : undefined} domain={variable.scale ? [0, variable.scale.max] : variable.allowNegative ? ['auto', 'auto'] : [0, 'auto']} />
            <Tooltip />
            <Bar dataKey="value" name={variable.label} fill={variable.color ?? 'var(--primary-hex)'} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}

function TrendsSection({ pageVars }) {
  const [variableKey, setVariableKey] = useState(pageVars[0].key)
  const [mode, setMode] = useState('month')
  const [anchor, setAnchor] = useState(new Date())
  const [custom, setCustom] = useState(() => {
    const start = new Date()
    start.setDate(start.getDate() - 29)
    return { start: start.toLocaleDateString('en-CA'), end: getTodayInput() }
  })

  const variable = pageVars.find((v) => v.key === variableKey) ?? pageVars[0]
  const range = getRange(mode, anchor, custom)
  const days = getDaysBetween(range.start, range.end)
  const valid = days.length > 0
  const today = new Date()

  // Changing the view type starts again from the present, so Today really means today
  const cycleMode = (step) => {
    setMode(MODES[(MODES.indexOf(mode) + step + MODES.length) % MODES.length])
    setAnchor(new Date())
  }
  const movePeriod = (step) => setAnchor(mode === 'day'
    ? new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + step)
    : mode === 'month'
    ? new Date(anchor.getFullYear(), anchor.getMonth() + step, 1)
    : new Date(anchor.getFullYear() + step, 0, 1))

  const periodLabel = mode === 'day'
    ? (formatDate(anchor) === formatDate(today) ? 'Today' : anchor.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))
    : mode === 'month'
    ? anchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : String(anchor.getFullYear())

  const points = valid ? buildPoints(variable, range, getBucket(mode, days.length)) : []
  const values = valid ? valuesIn(variable, range) : []
  const elapsedDays = days.filter((day) => day <= today).length
  const previous = valid ? valuesIn(variable, getPreviousRange(mode, range)) : []
  const average = values.length ? mean(values) : null
  const change = average !== null && previous.length ? average - mean(previous) : null

  return (
    <div>
      <div className="flex flex-wrap items-end gap-4 mb-4">
        <VariableSelect label="Variable" value={variable.key} onChange={setVariableKey} variables={pageVars} />

        <div>
          <p className="text-sm text-gray-600">View</p>
          <div className="mt-1 flex items-center gap-1">
            <button onClick={() => cycleMode(-1)} aria-label="Previous view type" className={arrowButton}>‹</button>
            <span className="min-w-[7.5rem] text-center font-medium text-gray-800" data-testid="mode-label">{MODE_LABELS[mode]}</span>
            <button onClick={() => cycleMode(1)} aria-label="Next view type" className={arrowButton}>›</button>
          </div>
        </div>

        {mode === 'custom' ? (
          <>
            <label className="text-sm text-gray-600">
              From
              <input type="date" value={custom.start} max={custom.end || undefined} onChange={(e) => setCustom({ ...custom, start: e.target.value })} className={inputClass} />
            </label>
            <label className="text-sm text-gray-600">
              To
              <input type="date" value={custom.end} min={custom.start || undefined} max={getTodayInput()} onChange={(e) => setCustom({ ...custom, end: e.target.value })} className={inputClass} />
            </label>
          </>
        ) : (
          <div>
            <p className="text-sm text-gray-600">Period</p>
            <div className="mt-1 flex items-center gap-1">
              <button onClick={() => movePeriod(-1)} aria-label="Previous period" className={arrowButton}>‹</button>
              <span className="min-w-[9rem] text-center font-medium text-gray-800" data-testid="period-label">{periodLabel}</span>
              <button onClick={() => movePeriod(1)} aria-label="Next period" disabled={range.end >= startOfDay(today)} className={arrowButton}>›</button>
            </div>
          </div>
        )}
      </div>

      {mode === 'day' ? (
        <DayView variable={variable} day={range.start} />
      ) : !valid ? (
        <p className="text-amber-700 text-sm">Choose a start and end date. The end can&apos;t be before the start.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
            <Stat label="Average" value={average === null ? '—' : formatValue(variable, average)} />
            <Stat label="Lowest" value={values.length ? formatValue(variable, Math.min(...values)) : '—'} />
            <Stat label="Highest" value={values.length ? formatValue(variable, Math.max(...values)) : '—'} />
            <Stat label="Days logged" value={`${values.length} / ${elapsedDays}`} />
            <Stat label="vs previous" value={change === null ? '—' : `${change > 0 ? '+' : ''}${round(change)}`} detail="change in average" />
          </div>

          {values.length === 0 ? (
            <p className="text-gray-500 text-center py-12">No data for {variable.label} in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={points}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" interval="equidistantPreserveStart" />
                <YAxis domain={variable.scale ? [variable.scale.min, variable.scale.max] : ['auto', 'auto']} />
                <Tooltip />
                <Line type="linear" dataKey="value" name={variable.label} stroke={variable.color ?? 'var(--primary-hex)'} strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="linear" dataKey="trend" name="Trend" stroke="#9ca3af" strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
          <p className="text-xs text-gray-500 mt-2">
            {mode === 'year' ? 'Each point is the average of that month. ' : getBucket(mode, days.length) === 'week' ? 'Each point is the average of that week. ' : ''}
            The dashed line is the overall trend.
          </p>
        </>
      )}
    </div>
  )
}

export default TrendsSection
