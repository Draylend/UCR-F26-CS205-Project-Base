// Types of number a field can hold, and the units each one can be shown in.
// Every kind converts through a base unit (the first one listed) using `toBase` and `fromBase`.

const linear = (factor) => ({ toBase: (v) => v * factor, fromBase: (v) => v / factor })

export const KINDS = {
  count: { label: 'Count (whole numbers)', units: {} },
  weight: { label: 'Weight', units: { kg: linear(1), lbs: linear(0.45359237) } },
  distance: { label: 'Distance', units: { km: linear(1), mi: linear(1.609344) } },
  length: { label: 'Length / height', units: { cm: linear(1), in: linear(2.54) } },
  volume: { label: 'Volume', units: { ml: linear(1), l: linear(1000), 'fl oz': linear(29.5735295625), cups: linear(236.5882365) } },
  temperature: { label: 'Temperature', units: { '°C': { toBase: (v) => v, fromBase: (v) => v }, '°F': { toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 } } },
  energy: { label: 'Calories / energy', units: { kcal: linear(1), kJ: linear(0.2390057361) } },
  duration: { label: 'Time spent', units: { min: linear(1), hr: linear(60) } },
  other: { label: 'Other (your own unit)', units: {} },
}

export const KIND_IDS = Object.keys(KINDS)
export const hasUnitList = (kind) => Object.keys(KINDS[kind]?.units ?? {}).length > 0

// The two systems a person can prefer. They only choose the unit new fields start with.
export const SYSTEMS = {
  imperial: { weight: 'lbs', distance: 'mi', length: 'in', volume: 'fl oz', temperature: '°F', energy: 'kcal', duration: 'min' },
  metric: { weight: 'kg', distance: 'km', length: 'cm', volume: 'ml', temperature: '°C', energy: 'kcal', duration: 'min' },
}

export const defaultUnit = (kind, system = 'imperial') => SYSTEMS[system]?.[kind] ?? Object.keys(KINDS[kind]?.units ?? {})[0] ?? ''

const norm = (unit) => String(unit ?? '').trim().toLowerCase()
const ALIASES = { lb: 'lbs', pounds: 'lbs', kilograms: 'kg', calories: 'kcal', cal: 'kcal', minutes: 'min', mins: 'min', hours: 'hr', hrs: 'hr' }

// The canonical spelling of a unit within a kind, or undefined if the kind doesn't have it
export function canonicalUnit(kind, unit) {
  const wanted = ALIASES[norm(unit)] ?? norm(unit)
  return Object.keys(KINDS[kind]?.units ?? {}).find((u) => u.toLowerCase() === wanted)
}

// Fields made before kinds existed only have a unit, so the kind is worked out from it.
// A number without a unit stays "other" (decimals allowed), not "count".
export function kindOf(field) {
  if (field.kind && KINDS[field.kind]) return field.kind
  for (const kind of KIND_IDS) if (canonicalUnit(kind, field.unit)) return kind
  return 'other'
}

export function convert(value, kind, from, to) {
  const source = KINDS[kind]?.units[canonicalUnit(kind, from)]
  const target = KINDS[kind]?.units[canonicalUnit(kind, to)]
  if (!source || !target || !Number.isFinite(value)) return value
  return tidy(target.fromBase(source.toBase(value)))
}

// Keeps converted numbers readable (176.37 lbs, 0.254 l) without drifting far from the real value
export const tidy = (value) => Number(value.toFixed(Math.abs(value) < 10 ? 3 : 2))

// Converts every recorded value of one field, and any goal on it, from one unit to another
export function convertFieldData(data, trackerId, fieldId, kind, from, to) {
  const key = `${trackerId}.${fieldId}`
  return {
    ...data,
    entries: data.entries.map((entry) => (
      entry.trackerId === trackerId && typeof entry.values[fieldId] === 'number'
        ? { ...entry, values: { ...entry.values, [fieldId]: convert(entry.values[fieldId], kind, from, to) } }
        : entry
    )),
    goals: data.goals.map((goal) => (goal.variable === key ? { ...goal, target: convert(goal.target, kind, from, to) } : goal)),
  }
}
