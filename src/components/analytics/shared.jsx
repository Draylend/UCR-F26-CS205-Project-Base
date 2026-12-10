export const inputClass = 'mt-1 w-full border border-gray-300 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

export const round = (value, digits = 2) => Number(value.toFixed(digits))

export const formatValue = (variable, value) => `${round(value)}${variable.unit ? ` ${variable.unit}` : ''}`

export function VariableSelect({ label, value, onChange, variables }) {
  const groups = [...new Set(variables.map((variable) => variable.group))]
  return (
    <label className="text-sm text-gray-600">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {variables.filter((variable) => variable.group === group).map((variable) => (
              <option key={variable.key} value={variable.key}>{variable.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

export function Stat({ label, value, detail }) {
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-semibold text-indigo-700">{value}</p>
      {detail && <p className="text-xs text-gray-500">{detail}</p>}
    </div>
  )
}
