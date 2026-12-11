// Light/dark mode and the two interface colors. The app's Tailwind "indigo" is the primary color, "blue" is the secondary
// and the grays flip in dark mode; all of them read CSS variables, which this file fills in.

export const DEFAULT_THEME = { mode: 'system', primary: '#4f46e5', secondary: '#3b82f6' }

export const PRESETS = [
  { name: 'Indigo', primary: '#4f46e5', secondary: '#3b82f6' },
  { name: 'Ocean', primary: '#0e7490', secondary: '#0ea5e9' },
  { name: 'Forest', primary: '#15803d', secondary: '#84cc16' },
  { name: 'Sunset', primary: '#c2410c', secondary: '#f59e0b' },
  { name: 'Rose', primary: '#be185d', secondary: '#f472b6' },
  { name: 'Graphite', primary: '#475569', secondary: '#94a3b8' },
]

export const MODES = ['light', 'dark', 'system']
export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
const CACHE_KEY = 'healthTheme'

export const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (rgb, target, amount) => rgb.map((channel, i) => Math.round(channel + (target[i] - channel) * amount))
const WHITE = [255, 255, 255]
const BLACK = [0, 0, 0]

// Light mode: the chosen color is shade 600 (buttons), lighter tints below it and darker ones above it
const LIGHT = { 50: ['w', 0.92], 100: ['w', 0.84], 200: ['w', 0.68], 300: ['w', 0.5], 400: ['w', 0.28], 500: ['w', 0.12], 600: ['w', 0], 700: ['b', 0.15], 800: ['b', 0.3], 900: ['b', 0.45] }
// Dark mode: the light tints become deep dark ones (backgrounds) and the strong shades get a little lighter so text stays readable
const DARK = { 50: ['b', 0.88], 100: ['b', 0.8], 200: ['b', 0.65], 300: ['b', 0.45], 400: ['w', 0.3], 500: ['w', 0.18], 600: ['w', 0.1], 700: ['w', 0], 800: ['b', 0.15], 900: ['b', 0.3] }

export function shades(hex, dark = false) {
  const base = toRgb(isHex(hex) ? hex : DEFAULT_THEME.primary)
  const table = dark ? DARK : LIGHT
  return Object.fromEntries(SHADES.map((shade) => {
    const [target, amount] = table[shade]
    return [shade, mix(base, target === 'w' ? WHITE : BLACK, amount).join(' ')]
  }))
}

// Contrast of white text on this color (4.5 is comfortable; below 3 is hard to read)
export function contrastWithWhite(hex) {
  const lum = toRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2]
  return 1.05 / (L + 0.05)
}

export const normalizeTheme = (value) => {
  const theme = { ...DEFAULT_THEME }
  if (value && typeof value === 'object') {
    if (MODES.includes(value.mode)) theme.mode = value.mode
    if (isHex(value.primary)) theme.primary = value.primary.toLowerCase()
    if (isHex(value.secondary)) theme.secondary = value.secondary.toLowerCase()
  }
  return theme
}

export const isDark = (theme, systemDark) => theme.mode === 'dark' || (theme.mode === 'system' && systemDark)

// Writes the theme onto the page: the `dark` class and the color variables
export function applyTheme(theme, systemDark, root = document.documentElement) {
  const dark = isDark(theme, systemDark)
  root.classList.toggle('dark', dark)
  for (const [name, hex] of [['primary', theme.primary], ['secondary', theme.secondary]]) {
    const set = shades(hex, dark)
    for (const shade of SHADES) root.style.setProperty(`--${name}-${shade}`, set[shade])
  }
  // Charts paint with this one, since SVG attributes can't use the "r g b" form
  root.style.setProperty('--primary-hex', dark ? `rgb(${shades(theme.primary, true)[400].replaceAll(' ', ',')})` : theme.primary)
  root.style.setProperty('--secondary-hex', dark ? `rgb(${shades(theme.secondary, true)[400].replaceAll(' ', ',')})` : theme.secondary)
}

export function readCachedTheme() {
  try {
    return normalizeTheme(JSON.parse(localStorage.getItem(CACHE_KEY)))
  } catch {
    return { ...DEFAULT_THEME }
  }
}

export function cacheTheme(theme) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(theme))
  } catch { /* private mode: the theme just won't be remembered on this device */ }
}
