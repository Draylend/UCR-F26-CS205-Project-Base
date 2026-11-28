import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays, byDateDesc } from '../utils/helpers'
import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from '../utils/labels'
import WeeklyGraph from './WeeklyGraph'
import SleepWeeklyGraph from './SleepWeeklyGraph'

function SummaryCard({ title, value, detail }) {
  return (
    <div className="bg-white rounded-lg shadow-lg p-4">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-semibold text-indigo-700 mt-1">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{detail}</p>
    </div>
  )
}

function Dashboard() {
  const { moodEntries, sleepEntries } = useHealthData().data
  const week = getLastNDays(7).map(day => day.dateStr)

  const latestMood = [...moodEntries].sort((a, b) => b.id - a.id)[0]
  const lastSleep = [...sleepEntries].sort(byDateDesc)[0]

  const weekMoods = moodEntries.filter(entry => week.includes(entry.date))
  const avgMood = weekMoods.length > 0 ? weekMoods.reduce((sum, entry) => sum + entry.mood, 0) / weekMoods.length : null

  const weekSleep = sleepEntries.filter(entry => week.includes(entry.date))
  const nights = new Set(weekSleep.map(entry => entry.date)).size
  const avgSleep = nights > 0 ? weekSleep.reduce((sum, entry) => sum + entry.hours, 0) / nights : null

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Latest mood"
          value={latestMood ? `${latestMood.mood} / 5` : '—'}
          detail={latestMood ? `${MOOD_LABELS[latestMood.mood]} • ${latestMood.date} at ${latestMood.time}` : 'Nothing logged yet'}
        />
        <SummaryCard
          title="Last sleep"
          value={lastSleep ? `${lastSleep.hours} hrs` : '—'}
          detail={lastSleep ? `${SLEEP_QUALITY_LABELS[lastSleep.quality]} • ${lastSleep.date}` : 'Nothing logged yet'}
        />
        <SummaryCard
          title="7-day avg mood"
          value={avgMood !== null ? `${avgMood.toFixed(1)} / 5` : '—'}
          detail={`${weekMoods.length} entries this week`}
        />
        <SummaryCard
          title="7-day avg sleep"
          value={avgSleep !== null ? `${avgSleep.toFixed(1)} hrs` : '—'}
          detail={`${nights} nights logged this week`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WeeklyGraph />
        <SleepWeeklyGraph />
      </div>
    </div>
  )
}

export default Dashboard
