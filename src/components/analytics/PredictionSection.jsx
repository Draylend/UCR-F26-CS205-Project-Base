import { useState } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../../context/HealthDataContext'
import { formatDate } from '../../utils/helpers'
import { dayNumber, fitLinearModel } from '../../utils/stats'
import { VariableSelect, Stat, formatValue, round } from './shared'

const dayBefore = (dateStr) => {
  const date = new Date(dateStr)
  date.setDate(date.getDate() - 1)
  return formatDate(date)
}

// Choosing the variables to predict from: grouped by tracker, searchable, and collapsed so a long list stays short
function PredictorPicker({ variables, selected, targetKey, onToggle }) {
  const [query, setQuery] = useState('')
  const [overrides, setOverrides] = useState({}) // group -> opened or closed by hand
  const [expandAll, setExpandAll] = useState(false)
  const q = query.trim().toLowerCase()
  const groups = [...new Set(variables.map((variable) => variable.group))]
  const targetGroup = variables.find((variable) => variable.key === targetKey)?.group
  const chosen = selected.map((key) => variables.find((variable) => variable.key === key)).filter(Boolean)

  // The group of the variable being predicted starts open; the rest start closed
  const isOpen = (group) => Boolean(q) || expandAll || (overrides[group] ?? group === targetGroup)
  const toggleOpen = (group) => setOverrides((current) => ({ ...current, [group]: !isOpen(group) }))

  return (
    <fieldset className="mb-4">
      <legend className="text-sm text-gray-600 mb-1">Use these variables from the day before ({selected.length} selected)</legend>
      <div className="flex flex-wrap gap-1.5 mb-2" data-testid="selected-variables">
        {chosen.map((variable) => (
          <span key={variable.key} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 text-xs pl-2.5 pr-1 py-0.5 border border-indigo-200">
            {variable.label}
            <button
              type="button"
              onClick={() => onToggle(variable.key)}
              disabled={selected.length === 1}
              aria-label={`Remove ${variable.label}`}
              className="h-5 w-5 rounded-full hover:bg-indigo-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >×</button>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search variables"
          aria-label="Search variables"
          className="w-full sm:w-64 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
        <button type="button" onClick={() => setExpandAll(!expandAll)} className="text-sm text-indigo-600 hover:underline">
          {expandAll ? 'Collapse all' : `See all ${variables.length} variables`}
        </button>
      </div>
      <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
        {groups.map((group) => {
          const rows = variables.filter((variable) => variable.group === group && (!q || variable.label.toLowerCase().includes(q)))
          if (rows.length === 0) return null
          const count = rows.filter((variable) => selected.includes(variable.key)).length
          return (
            <div key={group}>
              <button
                type="button"
                onClick={() => toggleOpen(group)}
                aria-expanded={isOpen(group)}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
              >
                <span>{isOpen(group) ? '▾' : '▸'} {group}</span>
                <span className="text-xs font-normal text-gray-500">{count > 0 ? `${count} selected · ` : ''}{rows.length} {rows.length === 1 ? 'variable' : 'variables'}</span>
              </button>
              {isOpen(group) && (
                <div className="px-3 pb-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                  {rows.map((variable) => (
                    <label key={variable.key} className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={selected.includes(variable.key)}
                        disabled={selected.length === 1 && selected.includes(variable.key)}
                        onChange={() => onToggle(variable.key)}
                      />
                      {variable.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

function PredictionSection({ pageVars }) {
  const { variables } = useHealthData()
  const [targetKey, setTargetKey] = useState(pageVars[0].key)
  const [predictorKeys, setPredictorKeys] = useState([pageVars[0].key])

  const target = variables.find((v) => v.key === targetKey) ?? pageVars[0]
  const predictors = predictorKeys.map((key) => variables.find((v) => v.key === key)).filter(Boolean)

  const changeTarget = (key) => {
    setTargetKey(key)
    setPredictorKeys([key])
  }
  const togglePredictor = (key) => {
    if (predictorKeys.includes(key)) {
      if (predictorKeys.length > 1) setPredictorKeys(predictorKeys.filter((k) => k !== key))
    } else {
      setPredictorKeys([...predictorKeys, key])
    }
  }

  // One sample per day the target was logged, using the previous day's predictor values
  const samples = []
  target.values.forEach((value, dateStr) => {
    const row = predictors.map((p) => p.values.get(dayBefore(dateStr)))
    if (row.every((v) => v !== undefined)) samples.push({ dateStr, row, value })
  })
  samples.sort((a, b) => dayNumber(a.dateStr) - dayNumber(b.dateStr))

  const needed = Math.max(5, 3 * (predictors.length + 1))
  const fit = samples.length >= needed ? fitLinearModel(samples.map((s) => s.row), samples.map((s) => s.value)) : null

  // The forecast is for the day after the most recent day all predictors were logged
  const lastDay = [...predictors[0].values.keys()]
    .filter((dateStr) => predictors.every((p) => p.values.has(dateStr)))
    .sort((a, b) => dayNumber(b) - dayNumber(a))[0]

  // Keep forecasts inside the possible range of a labeled scale (such as 1 to 5)
  const clamp = (value) => (target.scale ? Math.min(target.scale.max, Math.max(target.scale.min, value)) : value)

  let forecast = null
  let chartData = []
  if (fit && lastDay) {
    const next = new Date(lastDay)
    next.setDate(next.getDate() + 1)
    forecast = { dateStr: formatDate(next), value: clamp(fit.predict(predictors.map((p) => p.values.get(lastDay)))) }
    chartData = [
      ...samples.map((s) => ({ label: s.dateStr.slice(0, -5), actual: round(s.value), predicted: round(clamp(fit.predict(s.row))) })),
      { label: `${forecast.dateStr.slice(0, -5)} (next)`, predicted: round(forecast.value) },
    ]
  }

  return (
    <div>
      <p className="text-sm text-gray-600 mb-4">
        Predicts the next day&apos;s value from the previous day&apos;s values of the variables you pick, using linear
        regression fitted by least squares (it minimizes the mean squared error).
      </p>

      <div className="flex flex-wrap items-end gap-4 mb-4">
        <VariableSelect label="Predict" value={target.key} onChange={changeTarget} variables={variables} />
      </div>

      <PredictorPicker variables={variables} selected={predictorKeys} targetKey={target.key} onToggle={togglePredictor} />

      {!fit ? (
        <p className="text-gray-600 text-sm" data-testid="prediction-summary">
          Not enough data yet. With {predictors.length} {predictors.length === 1 ? 'variable' : 'variables'} selected this needs
          at least {needed} days where {target.label} and the previous day&apos;s values were all logged. So far: {samples.length}.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
            <Stat
              label={`Predicted ${target.label}`}
              value={formatValue(target, forecast.value)}
              detail={`for ${forecast.dateStr}`}
            />
            <Stat label="MSE" value={round(fit.mse, 3)} detail="error on the data it learned from" />
            <Stat label="Cross-validated MSE" value={round(fit.looMse, 3)} detail="leave-one-day-out estimate" />
            <Stat label="Baseline MSE" value={round(fit.baselineMse, 3)} detail="just guessing the average" />
            <Stat label="R²" value={round(fit.r2)} detail={`${samples.length} days of data`} />
          </div>

          <p className="text-gray-700 mb-1" data-testid="prediction-summary">
            {fit.looMse < fit.baselineMse
              ? 'These variables predict the next value better than guessing the average.'
              : 'These variables are no better than guessing the average, so treat the forecast with caution.'}
          </p>
          <p className="text-xs text-gray-500 mb-4">Lower MSE (mean squared error) is better. Cross-validated MSE is the honest one: it scores each day using a model that never saw it.</p>

          <div className="overflow-x-auto mb-4">
            <table className="text-sm w-full max-w-lg">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-1 pr-4 font-medium">Variable (day before)</th>
                  <th className="py-1 font-medium">Effect on {target.label}</th>
                </tr>
              </thead>
              <tbody>
                {predictors.map((p, i) => (
                  <tr key={p.key} className="border-t border-gray-100">
                    <td className="py-1 pr-4 text-gray-700">{p.label}</td>
                    <td className="py-1 text-gray-700">{fit.coefs[i] > 0 ? '+' : ''}{round(fit.coefs[i], 3)} per 1 {p.unit ?? 'unit'}</td>
                  </tr>
                ))}
                <tr className="border-t border-gray-100">
                  <td className="py-1 pr-4 text-gray-700">Starting value</td>
                  <td className="py-1 text-gray-700">{round(fit.intercept, 3)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" interval="equidistantPreserveStart" />
              <YAxis domain={target.scale ? [target.scale.min, target.scale.max] : ['auto', 'auto']} />
              <Tooltip />
              <Legend />
              <Line type="linear" dataKey="actual" name="Actual" stroke={target.color ?? 'var(--primary-hex)'} strokeWidth={2} dot={{ r: 2 }} connectNulls />
              <Line type="linear" dataKey="predicted" name="Predicted" stroke="#f97316" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  )
}

export default PredictionSection
