import { Fragment, useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { useDashboard } from '../context/DashboardContext'
import { byDateDesc } from '../utils/helpers'
import { computeSummary, resolveSummary, summaryFields, statsFor, RANGES } from '../utils/summary'
import { SECTIONS } from '../utils/variables'
import { availableItems, isFavorite } from '../utils/dashboardPrefs'
import { trackerColor } from '../utils/appearance'
import TrackerGraph from './TrackerGraph'
import TrackerName from './TrackerName'
import { AnalyticsSection } from './analytics/AnalyticsPanel'

// How many of each kind show before "See all", so a long list doesn't push everything off the screen
const LIMITS = { cards: 10, graphs: 6, widgets: 3 }

function SummaryCard({ title, value, detail, color, pinned }) {
  return (
    <div className="bg-white rounded-lg shadow-lg p-4 border-t-4" style={{ borderTopColor: color }}>
      <p className="text-sm text-gray-500">{pinned && <span title="Pinned" aria-label="Pinned">📌 </span>}{title}</p>
      <p className="font-display text-2xl font-semibold text-indigo-700 mt-1">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{detail}</p>
    </div>
  )
}

// Shows the first few items, with a button for the rest
function Limited({ items, limit, noun, children }) {
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, limit)
  return (
    <>
      {children(shown)}
      {items.length > limit && (
        <div className="text-center">
          <button
            onClick={() => setAll(!all)}
            className="mt-2 px-4 py-1.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {all ? `Show fewer ${noun}` : `See all ${items.length} ${noun}`}
          </button>
        </div>
      )}
    </>
  )
}

const starButton = (on) => `h-8 w-8 rounded-lg text-lg leading-none border ${on ? 'border-amber-300 bg-amber-50 text-amber-500' : 'border-gray-300 text-gray-400 hover:bg-gray-50'}`

// Choose what a tracker's summary card says: which field, which statistic, over what time
function SummaryPicker({ tracker, saved, onChange }) {
  const cfg = resolveSummary(tracker, saved)
  const fields = summaryFields(tracker)
  const select = 'border border-gray-300 rounded-lg px-2 py-1 text-sm bg-white text-gray-800 max-w-full'
  const pick = (change) => {
    const next = { ...cfg, ...change }
    // A different field offers different statistics, so fall back to Total if the old one no longer applies
    if (!statsFor(next.field).some((s) => s.id === next.stat)) next.stat = 'total'
    onChange(next)
  }
  return (
    <div className="ml-10 mb-2 mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-600" data-testid="summary-picker">
      <span className="font-medium">Summary:</span>
      {fields.length > 1 && (
        <select aria-label={`Summary field for ${tracker.name}`} value={String(cfg.field)} onChange={(e) => pick({ field: fields.find((f) => String(f.id) === e.target.value).id })} className={select}>
          {fields.map((f) => <option key={f.id} value={String(f.id)}>{f.label}</option>)}
        </select>
      )}
      <select aria-label={`Summary statistic for ${tracker.name}`} value={cfg.stat} onChange={(e) => pick({ stat: e.target.value })} className={select}>
        {statsFor(cfg.field).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <select aria-label={`Summary period for ${tracker.name}`} value={cfg.range} onChange={(e) => pick({ range: e.target.value })} className={select}>
        {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </select>
      {saved && <button onClick={() => onChange(null)} className="text-indigo-600 hover:underline">Use default</button>}
    </div>
  )
}

// Pick what the dashboard shows: star an item to show it, pin it to keep it first
function Customizer({ onClose }) {
  const { data } = useHealthData()
  const { prefs, toggleFavorite, togglePin, reset, setSummary } = useDashboard()
  const [query, setQuery] = useState('')
  const items = availableItems(data.trackers)
  const q = query.trim().toLowerCase()
  const matches = (item) => !q || item.label.toLowerCase().includes(q)
  const sectionLabel = Object.fromEntries(SECTIONS.map((s) => [s.id, s.label]))

  return (
    <section className="bg-white rounded-lg shadow-lg p-4 sm:p-6" aria-label="Customize dashboard" data-testid="customizer">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-xl font-semibold text-gray-800">Customize your dashboard</h2>
        <button onClick={onClose} className="px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm font-medium">Done</button>
      </div>
      <p className="text-sm text-gray-600 mb-3">
        Star the trackers and analytics you want to see. Pin (📌) the ones you want first. Stars apply to the Favorites view.
      </p>
      {items.length > 8 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search trackers and analytics"
          aria-label="Search the list"
          className="mb-3 w-full sm:max-w-sm border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
      )}
      <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
        {data.trackers.map((tracker) => {
          const rows = items.filter((item) => item.trackerId === tracker.id && matches(item))
          if (rows.length === 0) return null
          return (
            <div key={tracker.id} className="p-2">
              {rows.map((item) => {
                const on = isFavorite(prefs, item.key)
                const pinned = prefs.pinned.includes(item.key)
                const isTracker = item.kind === 'tracker'
                return (
                  <Fragment key={item.key}>
                  <div className={`flex items-center gap-2 py-1 ${isTracker ? '' : 'pl-6'}`}>
                    <button onClick={() => toggleFavorite(item.key)} aria-pressed={on} aria-label={`Favorite ${item.label}`} title={on ? 'Remove from dashboard' : 'Show on dashboard'} className={starButton(on)}>{on ? '★' : '☆'}</button>
                    <button onClick={() => togglePin(item.key)} aria-pressed={pinned} aria-label={`Pin ${item.label}`} title={pinned ? 'Unpin' : 'Pin to the top'} className={`h-8 w-8 rounded-lg text-sm border ${pinned ? 'border-indigo-300 bg-indigo-50' : 'border-gray-300 opacity-50 hover:opacity-100'}`}>📌</button>
                    <span className={`text-sm min-w-0 truncate ${isTracker ? 'font-medium text-gray-800' : 'text-gray-600'}`}>
                      {isTracker ? <>{<TrackerName tracker={tracker} />} <span className="font-normal text-gray-500">(summary and graph)</span></> : sectionLabel[item.section]}
                    </span>
                  </div>
                  {isTracker && on && <SummaryPicker tracker={tracker} saved={prefs.summaries[tracker.id]} onChange={(cfg) => setSummary(tracker.id, cfg)} />}
                  </Fragment>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="mt-3"><button onClick={reset} className="text-sm text-indigo-600 hover:underline">Reset (show every tracker)</button></div>
    </section>
  )
}

function Dashboard() {
  const { data } = useHealthData()
  const { trackers, entries } = data
  const { prefs, setView, visible } = useDashboard()
  const [customizing, setCustomizing] = useState(false)

  if (trackers.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6 text-gray-600">
        No trackers yet. Use the + button to create one.
      </div>
    )
  }

  const trackerItems = visible.filter((item) => item.kind === 'tracker')
  const widgets = visible.filter((item) => item.kind === 'analytics')
  const byId = Object.fromEntries(trackers.map((tracker) => [tracker.id, tracker]))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3" data-tour="dash-controls">
        <div role="radiogroup" aria-label="Dashboard view" className="inline-flex rounded-lg border border-gray-300 overflow-hidden bg-white">
          {[['favorites', 'Favorites'], ['all', 'All trackers']].map(([id, label]) => (
            <button
              key={id}
              role="radio"
              aria-checked={prefs.view === id}
              onClick={() => setView(id)}
              className={`px-4 py-2 text-sm font-medium ${prefs.view === id ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          data-tour="customize"
          onClick={() => setCustomizing(!customizing)}
          aria-expanded={customizing}
          className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          ★ Customize
        </button>
      </div>

      {customizing && <Customizer onClose={() => setCustomizing(false)} />}

      {visible.length === 0 && (
        <div className="bg-white rounded-lg shadow-lg p-6 text-gray-600" data-testid="empty-favorites">
          Nothing is starred yet. Use <strong>Customize</strong> to choose what to show here, or switch to <strong>All trackers</strong>.
        </div>
      )}

      {trackerItems.length > 0 && (
        <>
          <Limited items={trackerItems} limit={LIMITS.cards} noun="trackers">
            {(shown) => (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {shown.map((item) => {
                  const tracker = byId[item.trackerId]
                  const { text, label } = computeSummary(tracker, entries, prefs.summaries[tracker.id])
                  const last = entries.filter((entry) => entry.trackerId === tracker.id).sort(byDateDesc)[0]
                  return (
                    <SummaryCard
                      key={item.key}
                      title={<TrackerName tracker={tracker} />}
                      color={trackerColor(tracker)}
                      pinned={item.pinned}
                      value={text}
                      detail={`${label} • ${last ? `last logged ${last.date}` : 'nothing logged yet'}`}
                    />
                  )
                })}
              </div>
            )}
          </Limited>

          <Limited items={trackerItems} limit={LIMITS.graphs} noun="graphs">
            {(shown) => (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {shown.map((item) => <TrackerGraph key={item.key} tracker={byId[item.trackerId]} />)}
              </div>
            )}
          </Limited>
        </>
      )}

      {widgets.length > 0 && (
        <Limited items={widgets} limit={LIMITS.widgets} noun="analytics">
          {(shown) => (
            <div className="space-y-6">
              {shown.map((item) => (
                <section key={item.key} className="bg-white rounded-lg shadow-lg p-4 sm:p-6" data-testid="analytics-widget">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">
                    {item.pinned && <span title="Pinned">📌 </span>}
                    <TrackerName tracker={byId[item.trackerId]} /> · {SECTIONS.find((s) => s.id === item.section).label}
                  </h3>
                  <AnalyticsSection section={item.section} tracker={byId[item.trackerId]} />
                </section>
              ))}
            </div>
          )}
        </Limited>
      )}
    </div>
  )
}

export default Dashboard
