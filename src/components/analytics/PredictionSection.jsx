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

      <fieldset className="mb-4">
        <legend className="text-sm text-gray-600 mb-1">Use these variables from the day before ({predictors.length} selected)</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1">
          {variables.map((variable) => (
            <label key={variable.key} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={predictorKeys.includes(variable.key)}
                disabled={predictorKeys.length === 1 && predictorKeys.includes(variable.key)}
                onChange={() => togglePredictor(variable.key)}
              />
              {variable.label}
            </label>
          ))}
        </div>
      </fieldset>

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
