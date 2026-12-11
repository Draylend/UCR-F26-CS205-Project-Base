import { useEffect, useMemo, useRef, useState } from 'react'
import { useHealthData } from '../context/HealthDataContext'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/helpers'

const COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#14b8a6', '#eab308']
const DURATION = 3200

const prefersReducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// Fires confetti from both sides of the screen. Draws on a temporary canvas that ignores the mouse and removes itself.
export function launchConfetti() {
  if (prefersReducedMotion()) return
  const canvas = document.createElement('canvas')
  canvas.setAttribute('data-testid', 'confetti')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' })
  const ratio = window.devicePixelRatio || 1
  canvas.width = window.innerWidth * ratio
  canvas.height = window.innerHeight * ratio
  document.body.appendChild(canvas)
  const context = canvas.getContext('2d')
  context.scale(ratio, ratio)

  const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary-hex').trim()
  const palette = primary ? [primary, ...COLORS] : COLORS
  const { innerWidth: width, innerHeight: height } = window
  const pieces = Array.from({ length: 150 }, (_, i) => {
    const fromLeft = i % 2 === 0
    const angle = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9
    const speed = 9 + Math.random() * 9
    return {
      x: fromLeft ? width * 0.1 : width * 0.9,
      y: height * 0.75,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 6,
      color: palette[i % palette.length],
      spin: Math.random() * Math.PI,
      spinSpeed: (Math.random() - 0.5) * 0.4,
    }
  })

  const start = performance.now()
  const frame = (now) => {
    const age = now - start
    context.clearRect(0, 0, width, height)
    for (const p of pieces) {
      p.vy += 0.32
      p.vx *= 0.99
      p.x += p.vx
      p.y += p.vy
      p.spin += p.spinSpeed
      context.save()
      context.globalAlpha = Math.max(0, Math.min(1, (DURATION - age) / 800))
      context.translate(p.x, p.y)
      context.rotate(p.spin)
      context.fillStyle = p.color
      context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
      context.restore()
    }
    if (age < DURATION) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}

// Remembers which goals already had their celebration today, so logging again doesn't repeat it
function alreadyCelebrated(goalId, today) {
  try {
    const saved = JSON.parse(localStorage.getItem('healthCelebrated'))
    return saved?.date === today && saved.ids.includes(goalId)
  } catch {
    return false
  }
}

function markCelebrated(goalIds, today) {
  try {
    const saved = JSON.parse(localStorage.getItem('healthCelebrated'))
    const ids = saved?.date === today ? saved.ids : []
    localStorage.setItem('healthCelebrated', JSON.stringify({ date: today, ids: [...new Set([...ids, ...goalIds])] }))
  } catch { /* the celebration may repeat; that's all */ }
}

// Watches the goals and celebrates when logging an entry pushes one over its target.
// Only "at least" goals count: an "at most" goal is only really reached once the day is over.
export function CelebrationLayer() {
  const { data, variables } = useHealthData()
  const { user } = useAuth()
  const enabled = user?.user_metadata?.celebrate !== false
  const [message, setMessage] = useState(null)
  const previous = useRef(null)
  const today = formatDate(new Date())

  const met = useMemo(() => new Set(data.goals.filter((goal) => {
    if (goal.comparator !== 'atLeast') return false
    const value = variables.find((variable) => variable.key === goal.variable)?.values.get(today)
    return value !== undefined && value >= goal.target
  }).map((goal) => goal.id)), [data.goals, variables, today])

  useEffect(() => {
    const before = previous.current
    const ids = new Set(data.entries.map((entry) => entry.id))
    previous.current = { met, ids }
    if (!before) return // the first look is just what was already true when the page opened
    const added = [...ids].filter((id) => !before.ids.has(id)).length
    // A few new entries means someone logged something; many at once is an import or a sync, which shouldn't celebrate
    if (added < 1 || added > 3) return
    const reached = data.goals.filter((goal) => met.has(goal.id) && !before.met.has(goal.id) && !alreadyCelebrated(goal.id, today))
    if (reached.length === 0) return
    markCelebrated(reached.map((goal) => goal.id), today)
    const variable = variables.find((v) => v.key === reached[0].variable)
    setMessage(`Goal reached: ${variable?.label ?? 'your goal'}${reached.length > 1 ? ` and ${reached.length - 1} more` : ''}`)
    if (enabled) launchConfetti()
  }, [met, data.entries.length])

  useEffect(() => {
    if (!message) return undefined
    const timer = setTimeout(() => setMessage(null), 6000)
    return () => clearTimeout(timer)
  }, [message])

  if (!message) return null
  return (
    <div role="status" data-testid="goal-toast" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] max-w-[90vw] flex items-center gap-3 rounded-lg bg-gray-900 text-white px-4 py-3 shadow-xl">
      <span aria-hidden="true">🎉</span>
      <span className="text-sm font-medium">{message}</span>
      <button onClick={() => setMessage(null)} aria-label="Dismiss" className="ml-2 text-gray-300 hover:text-white">×</button>
    </div>
  )
}
