import { useState } from 'react'
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useHealthData } from '../../context/HealthDataContext'
import { formatDate } from '../../utils/helpers'
import { linearFit, pearson } from '../../utils/stats'
import { VariableSelect, Stat, inputClass, round } from './shared'

function describeRelationship(r) {
  const size = Math.abs(r)
  if (size < 0.1) return 'no meaningful relationship'
  const strength = size < 0.3 ? 'a weak' : size < 0.5 ? 'a moderate' : size < 0.7 ? 'a strong' : 'a very strong'
  return `${strength} ${r > 0 ? 'positive' : 'negative'} relationship`
}

function CorrelationSection({ pageVars }) {
  const { variables } = useHealthData()
  const [xKey, setXKey] = useState(pageVars[0].key)
  // Start by comparing against the first variable from a different tracker
  const [yKey, setYKey] = useState((variables.find((v) => v.tracker !== pageVars[0].tracker) ?? variables[0]).key)
  const [lag, setLag] = useState(0)

  const x = variables.find((v) => v.key === xKey) ?? pageVars[0]
  const y = variables.find((v) => v.key === yKey) ?? variables[0]

  // Pair each day of X with Y on the same day (or the next day) when both were logged
  const pairs = []
  if (x.key !== y.key) {
    x.values.forEach((xValue, dateStr) => {
      const date = new Date(dateStr)
      date.setDate(date.getDate() + lag)
      const yValue = y.values.get(formatDate(date))
      if (yValue !== undefined) pairs.push({ x: round(xValue), y: round(yValue) })
    })
  }

  const r = pearson(pairs.map((p) => p.x), pairs.map((p) => p.y))
  const fit = r === null ? null : linearFit(pairs.map((p) => p.x), pairs.map((p) => p.y))
  const xs = pairs.map((p) => p.x)
  const fitLine = fit && [Math.min(...xs), Math.max(...xs)].map((px) => ({ x: px, y: round(fit.intercept + fit.slope * px) }))
  const whenText = lag === 0 ? 'the same day' : 'the next day'

  return (
    <div>
      <div className="flex flex-wrap items-end gap-4 mb-4">
        <VariableSelect label="First variable" value={x.key} onChange={setXKey} variables={variables} />
        <VariableSelect label="Second variable" value={y.key} onChange={setYKey} variables={variables} />
        <label className="text-sm text-gray-600">
          Second variable is measured
          <select value={lag} onChange={(e) => setLag(Number(e.target.value))} className={inputClass}>
            <option value={0}>the same day</option>
            <option value={1}>the next day</option>
          </select>
        </label>
      </div>

      {x.key === y.key ? (
        <p className="text-amber-700 text-sm">Pick two different variables to compare.</p>
      ) : r === null ? (
        <p className="text-gray-600 text-sm" data-testid="correlation-summary">
          Not enough data yet. This needs at least 3 days where both variables were logged, and each one has to change
          from day to day. Overlapping days so far: {pairs.length}.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Stat label="Correlation (r)" value={round(r)} detail="from -1 to +1" />
            <Stat label="r²" value={round(r * r)} detail="share of variation shared" />
            <Stat label="Days compared" value={pairs.length} />
            <Stat label="Direction" value={Math.abs(r) < 0.1 ? 'None' : r > 0 ? 'Positive' : 'Negative'} />
          </div>
          <p className="text-gray-700 mb-1" data-testid="correlation-summary">
            {x.label} and {y.label} ({whenText}) show {describeRelationship(r)}.
            {Math.abs(r) >= 0.1 && ` On days when ${x.label} is higher, ${y.label} tends to be ${r > 0 ? 'higher' : 'lower'}.`}
          </p>
          {pairs.length < 10 && (
            <p className="text-sm text-amber-700 mb-1">Only {pairs.length} days overlap, so treat this as tentative.</p>
          )}
          <p className="text-xs text-gray-500 mb-4">Correlation shows that two things move together, not that one causes the other.</p>

          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" dataKey="x" name={x.label} domain={['auto', 'auto']} label={{ value: x.label, position: 'insideBottom', offset: -10 }} />
              <YAxis type="number" dataKey="y" name={y.label} domain={['auto', 'auto']} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} />
              <Scatter name="Days" data={pairs} fill={x.color ?? 'var(--primary-hex)'} />
              <Scatter name="Best-fit line" data={fitLine} line={{ stroke: '#ef4444', strokeWidth: 2 }} shape={() => null} legendType="none" />
            </ScatterChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  )
}

export default CorrelationSection
