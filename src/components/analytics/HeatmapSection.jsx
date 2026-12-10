import { useState } from 'react'
import { formatDate } from '../../utils/helpers'
import { VariableSelect, Stat, round } from './shared'
import { colorRamp, isColor } from '../../utils/appearance'

// Index 0 means no entry; 1 to 5 run from the lowest to the highest number on the scale
const DEFAULT_COLORS = ['#ebedf0', '#c6f6d5', '#86efac', '#4ade80', '#16a34a', '#14532d']
const WEEKDAYS = ['', 'Mon', '', 'Wed', '', 'Fri', '']
const CELL = 12
const GAP = 3
const yearButton = 'w-8 h-8 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed'

function HeatmapSection({ pageVars }) {
  const [variableKey, setVariableKey] = useState(pageVars[0].key)
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)

  const variable = pageVars.find((v) => v.key === variableKey) ?? pageVars[0]
  const { min, max, labels } = variable.scale
  const COLORS = isColor(variable.color) ? [DEFAULT_COLORS[0], ...colorRamp(variable.color)] : DEFAULT_COLORS
  const levelOf = (value) => 1 + Math.round(((value - min) / (max - min)) * 4)
  const earliestYear = Math.min(thisYear, ...[...variable.values.keys()].map((date) => new Date(date).getFullYear()))

  // Columns are weeks starting on Sunday, like GitHub's contribution graph
  const gridStart = new Date(year, 0, 1)
  gridStart.setDate(gridStart.getDate() - gridStart.getDay())
  const weeks = []
  for (const cursor = new Date(gridStart); cursor <= new Date(year, 11, 31); cursor.setDate(cursor.getDate() + 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const day = new Date(cursor)
      day.setDate(day.getDate() + i)
      return day.getFullYear() === year ? day : null
    }))
  }

  const loggedValues = weeks.flat()
    .map((day) => day && variable.values.get(formatDate(day)))
    .filter((value) => value !== undefined && value !== null)
  const average = loggedValues.length ? loggedValues.reduce((sum, value) => sum + value, 0) / loggedValues.length : null

  return (
    <div>
      <div className="flex flex-wrap items-end gap-4 mb-4">
        {pageVars.length > 1 && <VariableSelect label="Variable" value={variable.key} onChange={setVariableKey} variables={pageVars} />}
        <div>
          <p className="text-sm text-gray-600">Year</p>
          <div className="mt-1 flex items-center gap-1">
            <button onClick={() => setYear(year - 1)} disabled={year <= earliestYear} aria-label="Previous year" className={yearButton}>‹</button>
            <span className="min-w-[4rem] text-center font-medium text-gray-800" data-testid="heatmap-year">{year}</span>
            <button onClick={() => setYear(year + 1)} disabled={year >= thisYear} aria-label="Next year" className={yearButton}>›</button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Days logged" value={loggedValues.length} />
          <Stat label="Average" value={average === null ? '—' : round(average)} />
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-block">
          <div className="flex" style={{ marginLeft: 30, height: 14 }}>
            {weeks.map((week, w) => {
              const firstOfMonth = week.find((day) => day && day.getDate() === 1)
              return (
                <div key={w} className="relative" style={{ width: CELL, marginRight: GAP }}>
                  {firstOfMonth && (
                    <span className="absolute text-[10px] text-gray-500 whitespace-nowrap">
                      {firstOfMonth.toLocaleDateString('en-US', { month: 'short' })}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex">
            <div className="flex flex-col mr-1.5" style={{ width: 24, gap: GAP }}>
              {WEEKDAYS.map((name, i) => (
                <div key={i} className="text-[10px] text-gray-500" style={{ height: CELL, lineHeight: `${CELL}px` }}>{name}</div>
              ))}
            </div>
            {weeks.map((week, w) => (
              <div key={w} className="flex flex-col" style={{ gap: GAP, marginRight: GAP }}>
                {week.map((day, d) => {
                  if (!day) return <div key={d} style={{ width: CELL, height: CELL }} />
                  const dateStr = formatDate(day)
                  const value = variable.values.get(dateStr)
                  const level = value === undefined ? 0 : levelOf(value)
                  const rounded = value === undefined ? null : Math.round(value)
                  const tooltip = value === undefined
                    ? `${dateStr}: no entry`
                    : `${dateStr}: ${rounded}${labels[rounded] ? ` – ${labels[rounded]}` : ''}${Number.isInteger(value) ? '' : ` (average ${round(value)})`}`
                  return (
                    <div
                      key={d}
                      data-date={dateStr}
                      data-level={level}
                      title={tooltip}
                      className="rounded-sm"
                      style={{ width: CELL, height: CELL, backgroundColor: COLORS[level] }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3 text-xs text-gray-500">
        <span>{labels[min]}</span>
        {COLORS.slice(1).map((color) => <span key={color} className="rounded-sm" style={{ width: CELL, height: CELL, backgroundColor: color }} />)}
        <span>{labels[max]}</span>
        <span className="ml-4 inline-flex items-center gap-1">
          <span className="rounded-sm" style={{ width: CELL, height: CELL, backgroundColor: COLORS[0] }} /> no entry
        </span>
      </div>
    </div>
  )
}

export default HeatmapSection
