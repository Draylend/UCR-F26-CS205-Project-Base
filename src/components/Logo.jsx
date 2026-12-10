import { useState } from 'react'

// The two logo images in public/. "tone" picks the rounded background behind the logo from the theme colors:
//   'primary'   the user's primary color
//   'secondary' the user's secondary color
//   'both'      a blend from primary to secondary
// Change the tone here to restyle a logo; the colors follow the user's theme automatically.
const LOGOS = {
  dashboard: { src: '/logo_dashboard.png', tone: 'primary' },
  login: { src: '/logo_login.png', tone: 'primary' },
}

const TONES = {
  primary: 'bg-indigo-600',
  secondary: 'bg-blue-600',
  both: 'bg-gradient-to-br from-indigo-600 to-blue-600',
}

// The site logo on a rounded theme-colored background; if the image is missing it simply doesn't show.
// Give it a height (for example "h-14") through className; the width follows the image.
function Logo({ variant = 'dashboard', tone, className = '' }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  const logo = LOGOS[variant] ?? LOGOS.dashboard
  return (
    <div className={`flex w-fit max-w-full rounded-2xl p-2.5 sm:p-3 shadow-sm ${TONES[tone ?? logo.tone] ?? TONES.primary} ${className}`}>
      <img
        src={logo.src}
        alt="HealthTrack logo"
        className="block h-full w-auto max-w-full object-contain"
        onError={() => setBroken(true)}
        data-testid="logo"
      />
    </div>
  )
}

export default Logo
