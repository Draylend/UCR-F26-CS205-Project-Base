import { useState } from 'react'
import { newId } from '../../utils/ids'
import { useHealthData } from '../../context/HealthDataContext'
import { formatDate, getLastNDays } from '../../utils/helpers'
import { getStreaks } from '../../utils/stats'
import { VariableSelect, Stat, inputClass, formatValue } from './shared'

const COMPARATORS = { atLeast: 'at least', atMost: 'at most' }
const isNumber = (text) => text.trim() !== '' && Number.isFinite(Number(text))
// Calories, hours, minutes and so on can't be negative; only a custom number field (a temperature, say) may be
const isValidTarget = (text, variable) => isNumber(text) && (variable.allowNegative || Number(text) >= 0)

function GoalRow({ goal, variable, today }) {
  const { updateEntry, deleteEntry } = useHealthData()
  // Kept as text while typing so values like "7." and an empty box behave
  const [target, setTarget] = useState(String(goal.target))

  const meets = (value) => (goal.comparator === 'atMost' ? value <= goal.target : value >= goal.target)
  const metDays = new Set([...variable.values].filter(([, value]) => meets(value)).map(([date]) => date))
  const { current, longest } = getStreaks(metDays, today)
  const last30 = getLastNDays(30).filter((day) => metDays.has(day.dateStr)).length

  const todayValue = variable.values.get(today)
  const progress = todayValue === undefined ? 0
    : goal.target > 0 ? Math.min(100, (todayValue / goal.target) * 100)
    : todayValue > 0 ? 100 : 0
  const todayMet = todayValue !== undefined && meets(todayValue)

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3" data-testid="goal">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          <span className="font-semibold">{variable.label}</span>
          <select
            value={goal.comparator}
            onChange={(e) => updateEntry('goals', goal.id, { ...goal, comparator: e.target.value })}
            aria-label="Goal type"
            className="border border-gray-300 rounded-lg px-2 py-1"
          >
            {Object.entries(COMPARATORS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input
            type="number"
            step="any"
            min={variable.allowNegative ? undefined : 0}
            value={target}
            aria-label="Goal target"
            onChange={(e) => {
              setTarget(e.target.value)
              if (isValidTarget(e.target.value, variable)) updateEntry('goals', goal.id, { ...goal, target: Number(e.target.value) })
            }}
            className="w-24 border border-gray-300 rounded-lg px-2 py-1"
          />
          <span>{variable.unit ? `${variable.unit} per day` : 'per day'}</span>
        </div>
        <button onClick={() => deleteEntry('goals', goal.id)} className="text-sm font-medium text-red-500 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50">
          Delete goal
        </button>
      </div>

      <div>
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Today: {todayValue === undefined ? 'not logged yet' : formatValue(variable, todayValue)}</span>
          <span>{todayMet ? 'Goal met' : `Goal: ${COMPARATORS[goal.comparator]} ${goal.target}`}</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full ${todayMet ? 'bg-green-500' : goal.comparator === 'atMost' && todayValue > goal.target ? 'bg-red-400' : 'bg-indigo-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Current streak" value={`${current} ${current === 1 ? 'day' : 'days'}`} />
        <Stat label="Longest streak" value={`${longest} ${longest === 1 ? 'day' : 'days'}`} />
        <Stat label="Last 30 days" value={`${last30} / 30`} detail="days goal met" />
      </div>

      <div className="flex gap-1" aria-label="Last 7 days">
        {getLastNDays(7).map(({ dateStr, dayName }) => {
          const value = variable.values.get(dateStr)
          const state = value === undefined ? 'none' : meets(value) ? 'met' : 'missed'
          return (
            <div
              key={dateStr}
              data-state={state}
              title={`${dateStr}: ${value === undefined ? 'no data' : formatValue(variable, value)}`}
              className={`flex-1 text-center rounded py-1 text-xs font-medium ${
                state === 'met' ? 'bg-green-100 text-green-700' : state === 'missed' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-400'
              }`}
            >
              <div>{dayName}</div>
              <div>{state === 'met' ? '✓' : state === 'missed' ? '✗' : '–'}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function GoalsSection({ trackerKey, pageVars, entries }) {
  const { data, addEntry } = useHealthData()
  const [variableKey, setVariableKey] = useState(pageVars[0].key)
  const [comparator, setComparator] = useState('atLeast')
  const [target, setTarget] = useState('')
  const today = formatDate(new Date())

  const pickedVariable = pageVars.find((v) => v.key === variableKey) ?? pageVars[0]
  const logged = new Set(entries.map((entry) => entry.date))
  const logStreak = getStreaks(logged, today)
  const loggedLast30 = getLastNDays(30).filter((day) => logged.has(day.dateStr)).length

  const goals = data.goals.filter((goal) => goal.tracker === trackerKey && pageVars.some((v) => v.key === goal.variable))

  const handleAdd = () => {
    if (!isValidTarget(target, pickedVariable)) return
    addEntry('goals', { id: newId(), createdAt: new Date().toISOString(), tracker: trackerKey, variable: variableKey, comparator, target: Number(target) })
    setTarget('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-2">Consistency</h3>
        <div className="grid grid-cols-3 gap-3" data-testid="logging-streak">
          <Stat label="Logging streak" value={`${logStreak.current} ${logStreak.current === 1 ? 'day' : 'days'}`} detail="days in a row with an entry" />
          <Stat label="Longest streak" value={`${logStreak.longest} ${logStreak.longest === 1 ? 'day' : 'days'}`} />
          <Stat label="Last 30 days" value={`${loggedLast30} / 30`} detail="days logged" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-1">Daily goals</h3>
        <p className="text-xs text-gray-500 mb-2">A day counts toward a goal streak only if something was logged and it met the goal.</p>
        <div className="space-y-4">
          {goals.length === 0 && <p className="text-gray-500">No goals yet. Add one below to start a streak.</p>}
          {goals.map((goal) => (
            <GoalRow key={goal.id} goal={goal} variable={pageVars.find((v) => v.key === goal.variable)} today={today} />
          ))}
        </div>
      </div>

      <div className="border border-dashed border-gray-300 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Add a goal</h3>
        <div className="flex flex-wrap items-end gap-3">
          <VariableSelect label="Goal for" value={variableKey} onChange={setVariableKey} variables={pageVars} />
          <label className="text-sm text-gray-600">
            Each day I want
            <select value={comparator} onChange={(e) => setComparator(e.target.value)} className={inputClass}>
              {Object.entries(COMPARATORS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-600">
            Target
            <input type="number" step="any" min={pickedVariable.allowNegative ? undefined : 0} value={target} onChange={(e) => setTarget(e.target.value)} className={`${inputClass} w-28`} />
          </label>
          {isNumber(target) && !isValidTarget(target, pickedVariable) && (
            <p className="text-sm text-amber-700 basis-full">A goal for {pickedVariable.label} can&apos;t be negative.</p>
          )}
          <button
            onClick={handleAdd}
            disabled={!isValidTarget(target, pickedVariable)}
            className={`py-1.5 px-4 rounded-lg font-medium transition-colors ${
              isValidTarget(target, pickedVariable) ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-gray-200 text-gray-500 cursor-not-allowed'
            }`}
          >
            Add goal
          </button>
        </div>
      </div>
    </div>
  )
}

export default GoalsSection
