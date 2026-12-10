import { createdMs } from './ids'

export function getTodayFormatted() {
  const today = new Date()
  return today.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

// "2024-01-16" (from <input type="date">) -> "1/16/2024", matching entry.date elsewhere
export function formatInputDate(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

// "23:30" -> "11:30 PM"
export function formatClock(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

// Last n days ending today, oldest first
export function getLastNDays(n) {
  const today = new Date()
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(today)
    date.setDate(date.getDate() - (n - 1 - i))
    return {
      dateStr: date.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' }),
      dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
    }
  })
}

// Sort comparator: most recent date first, then most recently logged (entries can be backfilled, so the date comes first)
export function byDateDesc(a, b) {
  return new Date(b.date) - new Date(a.date) || createdMs(b) - createdMs(a)
}

// Oldest logged first / newest logged first. UUIDs have no order, so this uses createdAt.
export const byCreatedAsc = (a, b) => createdMs(a) - createdMs(b)
export const byCreatedDesc = (a, b) => createdMs(b) - createdMs(a)

// Today as "YYYY-MM-DD", the format <input type="date"> uses
export function getTodayInput() {
  return new Date().toLocaleDateString('en-CA')
}

// "M/D/YYYY", the format entry dates are stored in
export function formatDate(date) {
  return date.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

// Every day from start to end (inclusive) as Date objects
export function getDaysBetween(start, end) {
  const days = []
  const day = new Date(start)
  while (day <= end) {
    days.push(new Date(day))
    day.setDate(day.getDate() + 1)
  }
  return days
}
