import { useEffect, useRef, useState } from 'react'

// Each step can switch the page behind it (go) and outline an element (target: first selector that matches).
//   go: 'dashboard' | 'tracker' (the first tracker) | 'history' | 'data'
const STEPS = [
  {
    icon: '👋',
    title: (name) => (name ? `Welcome, ${name}!` : 'Welcome!'),
    body: 'Here is a quick tour of the main things you can do. It takes about a minute, and you can skip it now or replay it any time from your Account page.',
    go: 'dashboard',
  },
  {
    icon: '📋',
    title: () => 'Your trackers live in the tabs',
    body: 'Each tracker (Mood, Sleep, Exercise...) has its own tab. Open one to log an entry: pick the date, fill in the fields, add an optional note, and press Save. Your recent entries are listed right below. If there are too many tabs to fit, the rest are under "More".',
    target: ['[data-tour=tabs]'],
    go: 'tracker',
  },
  {
    icon: '➕',
    title: () => 'The + button makes new trackers',
    body: 'Press + to build your own tracker: choose a name, an emoji and a color, then add fields such as numbers (with units like kg or lbs), labeled scales, Yes/No, times, durations, dropdowns, or text. You can reorder fields with the arrows or by dragging. Starter trackers you deleted can be restored from the same page.',
    target: ['[data-tour=add]'],
  },
  {
    icon: '📊',
    title: () => 'The Dashboard is your overview',
    body: 'It shows a summary card and a graph for each tracker. Use the Daily / Weekly / Monthly / Yearly buttons on a graph to change its timeline. "Favorites" shows what you starred, and "All trackers" shows everything.',
    target: ['[data-tour=dash-controls]'],
    go: 'dashboard',
  },
  {
    icon: '⭐',
    title: () => 'Make the Dashboard yours',
    body: 'Press Customize. Star (★) the trackers and analytics you want on the Dashboard, pin (📌) the ones that should come first, and for each tracker choose what its summary card says: which field, which statistic (total, average, highest...), and over what period.',
    target: ['[data-tour=customize]'],
  },
  {
    icon: '📈',
    title: () => 'Analytics find the patterns',
    body: 'Below each tracker are its analytics: Trends over any period, Goals & streaks (set a goal and get confetti when you reach it), a Heatmap calendar, Correlation between two things you track, and Prediction of what comes next. You can turn each one on or off when you edit a tracker.',
    target: ['[data-tour=analytics]'],
    go: 'tracker',
  },
  {
    icon: '🕘',
    title: () => 'History: review and fix entries',
    body: 'History lists every entry for a tracker, newest first. Use it to look back at what you logged, and to delete an entry you logged by mistake.',
    target: ['[data-tour-tab=history]', '[data-tour=more]'],
    go: 'history',
  },
  {
    icon: '💾',
    title: () => 'Data Management: back up, import, clear',
    body: 'Export your data to a file as a backup, import a file to bring data in (from another device or an earlier backup), or clear everything and start fresh. Your data is also saved to your account automatically, so it follows you to other devices.',
    target: ['[data-tour-tab=data]', '[data-tour=more]'],
    go: 'data',
  },
  {
    icon: '👤',
    title: () => 'Your account',
    body: 'Click your name to open your Account page: switch to dark mode, pick the color scheme, choose kg/lbs or metric/imperial defaults, and change your name, password or email. The small status next to your name shows whether your latest changes are saved to your account.',
    target: ['[data-testid=account-link]'],
    go: 'dashboard',
  },
  {
    icon: '🎉',
    title: () => "You're all set",
    body: 'Start by opening a tracker and logging your first entry. If you ever want this tour again, open your Account page and press "Show the tutorial".',
    go: 'dashboard',
  },
]

export const TOUR_STEPS = STEPS.length

function Tour({ name, go, onClose }) {
  const [step, setStep] = useState(0)
  const swipe = useRef(null)
  const dialog = useRef(null)
  const next = useRef(null)
  const current = STEPS[step]
  const last = step === STEPS.length - 1

  // Show the page the step is about, then outline the thing it talks about
  useEffect(() => {
    if (current.go) go(current.go)
    let marked = null
    const mark = () => {
      if (marked) return
      for (const selector of current.target ?? []) {
        const el = document.querySelector(selector)
        if (el) {
          el.classList.add('tour-target')
          el.scrollIntoView({ block: 'start', behavior: 'auto' })
          marked = el
          return
        }
      }
    }
    const timers = [setTimeout(mark, 60), setTimeout(mark, 350)]
    next.current?.focus()
    return () => {
      timers.forEach(clearTimeout)
      document.querySelectorAll('.tour-target').forEach((el) => el.classList.remove('tour-target'))
    }
  }, [step])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key !== 'Tab' || !dialog.current) return
      const focusable = [...dialog.current.querySelectorAll('button')]
      const first = focusable[0]
      const end = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus() }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // On a touch screen, swipe the card sideways to move between steps
  const onTouchStart = (e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
  const onTouchEnd = (e) => {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0 && !last) setStep(step + 1)
    if (dx > 0 && step > 0) setStep(step - 1)
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" aria-hidden="true" />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        data-testid="tour"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="tour-sheet fixed z-50 inset-x-0 bottom-0 rounded-t-3xl sm:rounded-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[26rem] bg-white shadow-2xl border border-gray-200 px-5 pt-3 sm:pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[75vh] overflow-y-auto"
      >
        <div className="sm:hidden mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-300" aria-hidden="true" />
        <div key={step} className="tour-step">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-2xl" aria-hidden="true">{current.icon}</span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-indigo-600" data-testid="tour-progress">Step {step + 1} of {STEPS.length}</p>
              <h2 id="tour-title" className="text-lg font-semibold leading-snug text-gray-800">{current.title(name)}</h2>
            </div>
          </div>
          <p className="mt-3 text-[0.95rem] sm:text-sm text-gray-600 leading-relaxed">{current.body}</p>
        </div>
        <div className="mt-4 flex gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-indigo-500' : 'bg-gray-200'}`} />)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!last && <button onClick={onClose} className="order-last w-full text-center sm:order-first sm:w-auto sm:mr-auto px-2 py-2 text-sm text-gray-500 hover:text-gray-700 hover:underline">Skip tour</button>}
          {last && <span className="hidden sm:block sm:mr-auto" />}
          {step > 0 && <button onClick={() => setStep(step - 1)} className="px-5 py-2 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm font-medium">Back</button>}
          <button
            ref={next}
            onClick={() => (last ? onClose() : setStep(step + 1))}
            className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-sm font-semibold shadow-sm"
          >
            {last ? 'Get started' : 'Next'}
          </button>
        </div>
      </div>
    </>
  )
}

export default Tour
