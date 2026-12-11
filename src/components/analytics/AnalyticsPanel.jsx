import { useState } from 'react'
import { useHealthData } from '../../context/HealthDataContext'
import { SECTIONS, analyticsOf, pageEntries } from '../../utils/variables'
import TrendsSection from './TrendsSection'
import GoalsSection from './GoalsSection'
import HeatmapSection from './HeatmapSection'
import CorrelationSection from './CorrelationSection'
import PredictionSection from './PredictionSection'

// One analytics section of one tracker (used by the tracker's page and by the dashboard)
export function AnalyticsSection({ section, tracker }) {
  const { data, variables } = useHealthData()
  const pageVars = variables.filter((variable) => variable.tracker === tracker.id)
  if (pageVars.length === 0) return null
  return (
    <>
      {section === 'trends' && <TrendsSection pageVars={pageVars} />}
      {section === 'goals' && <GoalsSection trackerKey={tracker.id} pageVars={pageVars} entries={pageEntries(data, tracker.id)} />}
      {section === 'heatmap' && pageVars.some((variable) => variable.scale) && <HeatmapSection pageVars={pageVars.filter((variable) => variable.scale)} />}
      {section === 'correlation' && <CorrelationSection pageVars={pageVars} />}
      {section === 'prediction' && <PredictionSection pageVars={pageVars} />}
    </>
  )
}

function AnalyticsPanel({ tracker }) {
  const { data, variables } = useHealthData()
  const pageVars = variables.filter((variable) => variable.tracker === tracker.id)
  const enabled = analyticsOf(tracker)

  // The heatmap needs a labeled scale; custom trackers can switch sections off in their editor
  const sections = SECTIONS.filter((section) =>
    enabled[section.id] && (section.id !== 'heatmap' || pageVars.some((variable) => variable.scale))
  )
  const [selected, setSelected] = useState(sections[0]?.id)

  if (sections.length === 0) return null
  const active = sections.some((section) => section.id === selected) ? selected : sections[0].id

  return (
    <div className="bg-white rounded-lg shadow-lg p-6" data-tour="analytics">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-2xl font-semibold text-gray-800">Analytics</h2>
        <div className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <button
              key={section.id}
              onClick={() => setSelected(section.id)}
              className={`px-3 py-1 rounded-lg text-sm font-medium border transition-colors ${
                active === section.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
            >
              {section.label}
            </button>
          ))}
        </div>
      </div>

      {active === 'trends' && <TrendsSection pageVars={pageVars} />}
      {active === 'goals' && <GoalsSection trackerKey={tracker.id} pageVars={pageVars} entries={pageEntries(data, tracker.id)} />}
      {active === 'heatmap' && <HeatmapSection pageVars={pageVars.filter((variable) => variable.scale)} />}
      {active === 'correlation' && <CorrelationSection pageVars={pageVars} />}
      {active === 'prediction' && <PredictionSection pageVars={pageVars} />}
    </div>
  )
}

export default AnalyticsPanel
