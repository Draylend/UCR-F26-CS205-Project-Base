import { useHealthData } from '../context/HealthDataContext'
import { getLastNDays, byDateDesc, formatClock } from '../utils/helpers'
import { MOOD_LABELS, SLEEP_QUALITY_LABELS } from '../utils/labels'
import WeeklyGraph from './WeeklyGraph'
import SleepWeeklyGraph from './SleepWeeklyGraph'
import ExerciseWeeklyGraph from './ExerciseWeeklyGraph'
import NutritionWeeklyGraph from './NutritionWeeklyGraph'
import WeightGraph from './WeightGraph'
import CustomTrackerGraph from './CustomTrackerGraph'
import { getGraph } from '../utils/customTrackers'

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
  const { moodEntries, sleepEntries, exerciseEntries, nutritionEntries, weightEntries, customTrackers, customEntries } = useHealthData().data
  const week = getLastNDays(7).map(day => day.dateStr)
  const inWeek = (entries) => entries.filter(entry => week.includes(entry.date))
  const total = (entries, field) => entries.reduce((sum, entry) => sum + entry[field], 0)

  const latestMood = [...moodEntries].sort((a, b) => b.id - a.id)[0]
  const lastSleep = [...sleepEntries].sort(byDateDesc)[0]
  const lastWorkout = [...exerciseEntries].sort(byDateDesc)[0]
  const lastMeal = [...nutritionEntries].sort(byDateDesc)[0]
  const latestWeight = [...weightEntries].sort(byDateDesc)[0]

  const weekMoods = inWeek(moodEntries)
  const avgMood = weekMoods.length > 0 ? total(weekMoods, 'mood') / weekMoods.length : null

  const weekSleep = inWeek(sleepEntries)
  const nights = new Set(weekSleep.map(entry => entry.date)).size
  const avgSleep = nights > 0 ? total(weekSleep, 'hours') / nights : null

  const weekWorkouts = inWeek(exerciseEntries)

  const weekMeals = inWeek(nutritionEntries)
  const mealDays = new Set(weekMeals.map(entry => entry.date)).size
  const avgCalories = mealDays > 0 ? total(weekMeals, 'calories') / mealDays : null

  const weekWeights = inWeek(weightEntries).sort(byDateDesc)
  const weightChange = weekWeights.length > 1 ? weekWeights[0].weight - weekWeights.at(-1).weight : null

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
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
          title="Last workout"
          value={lastWorkout ? `${lastWorkout.duration} min` : '—'}
          detail={lastWorkout ? `${lastWorkout.type} • ${lastWorkout.calories} kcal • ${lastWorkout.date}` : 'Nothing logged yet'}
        />
        <SummaryCard
          title="Last meal"
          value={lastMeal ? `${lastMeal.calories} kcal` : '—'}
          detail={lastMeal ? `${lastMeal.meal} • ${lastMeal.date} at ${formatClock(lastMeal.time)}` : 'Nothing logged yet'}
        />
        <SummaryCard
          title="Latest weight"
          value={latestWeight ? `${latestWeight.weight} lbs` : '—'}
          detail={latestWeight ? latestWeight.date : 'Nothing logged yet'}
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
        <SummaryCard
          title="7-day exercise"
          value={`${total(weekWorkouts, 'duration')} min`}
          detail={`Workouts: ${weekWorkouts.length} • ${total(weekWorkouts, 'calories')} kcal burned`}
        />
        <SummaryCard
          title="7-day avg calories"
          value={avgCalories !== null ? `${Math.round(avgCalories)} kcal` : '—'}
          detail={`Logged on ${mealDays}/7 days`}
        />
        <SummaryCard
          title="7-day weight change"
          value={weightChange !== null ? `${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} lbs` : '—'}
          detail={`Weigh-ins this week: ${weekWeights.length}`}
        />
      </div>

      {customTrackers.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {customTrackers.map((tracker) => {
            const { summary, what, days } = getGraph(tracker, customEntries)
            return (
              <SummaryCard
                key={tracker.id}
                title={tracker.name}
                value={summary}
                detail={`${what} • last ${days} days`}
              />
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WeeklyGraph />
        <SleepWeeklyGraph />
        <ExerciseWeeklyGraph />
        <NutritionWeeklyGraph />
        <div className="lg:col-span-2">
          <WeightGraph />
        </div>
        {customTrackers.map((tracker) => (
          <CustomTrackerGraph key={tracker.id} tracker={tracker} />
        ))}
      </div>
    </div>
  )
}

export default Dashboard
