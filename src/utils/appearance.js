// Emoji choices for a tracker's icon, and the colors it can be drawn in on graphs
export const EMOJIS = [
  '😊', '😴', '🏃', '🍎', '⚖️', '💧', '💊', '🧘', '🏋️', '🚴', '🏊', '🚶', '🥗', '🍳', '🥤', '☕',
  '🍷', '🚭', '❤️', '🩺', '🧠', '😌', '😰', '😡', '😢', '🤒', '🌡️', '🦷', '👁️', '🛌', '☀️', '🌙',
  '📖', '✍️', '🎯', '⭐', '🔥', '🌱', '🐶', '🎵', '🧹', '💼', '🏠', '✈️', '📱', '🧴', '🩸', '🫀',
]

export const TRACKER_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#14b8a6',
  '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899',
]

export const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

// What a chart should paint with for this tracker (the interface's primary color when none was chosen)
export const trackerColor = (tracker) => (isColor(tracker?.color) ? tracker.color : 'var(--primary-hex)')

// A ramp of five shades from pale to full strength, for the heatmap
export function colorRamp(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return [0.25, 0.45, 0.65, 0.85, 1].map((t) => `rgb(${[r, g, b].map((c) => Math.round(255 + (c - 255) * t)).join(',')})`)
}
