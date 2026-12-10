const scale = (name) => Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((shade) => [shade, `rgb(var(--${name}-${shade}) / <alpha-value>)`]),
)

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // These read CSS variables (see index.css and utils/theme.js) so the interface colors can change at run time
      colors: {
        indigo: scale('primary'),
        blue: scale('secondary'),
        gray: scale('gray'),
      },
    },
  },
  plugins: [],
}
