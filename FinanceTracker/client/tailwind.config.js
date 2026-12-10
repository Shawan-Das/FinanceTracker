/** @type {import('tailwindcss').Config} */

// Semantic surface tokens. Values live in src/index.css as RGB channels on
// :root and .dark, so one class (e.g. `bg-surface`) is right in both themes
// and opacity modifiers (`bg-panel/80`) still work.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: token('canvas'),   // page background
        panel: token('panel'),     // sidebar, header, bottom nav
        surface: token('surface'), // cards, modals, popovers
        subtle: token('subtle'),   // inset areas, segmented tracks, table heads
        hover: token('hover'),     // hover fill for ghost controls
        line: {
          DEFAULT: token('line'),        // hairline borders
          strong: token('line-strong'),  // input borders, emphasized dividers
        },
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        // Tailwind v4 names used across the codebase; v3 lacks them.
        '2xs': '0 1px rgb(15 23 42 / 0.04)',
        xs: '0 1px 2px 0 rgb(15 23 42 / 0.05)',
        card: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.04)',
        'card-hover': '0 4px 12px -2px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.04)',
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.08)',
        'glass-dark': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
      },
      spacing: {
        'safe-b': 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
};
