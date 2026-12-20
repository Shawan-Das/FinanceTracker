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
        panel: token('panel'),     // header, bottom sheets
        surface: token('surface'), // cards, modals, popovers
        subtle: token('subtle'),   // inset areas, segmented tracks, table heads
        hover: token('hover'),     // hover fill for ghost controls
        line: {
          DEFAULT: token('line'),        // hairline borders
          strong: token('line-strong'),  // input borders, emphasized dividers
        },
        // Ink: the near-black used for the sidebar, hero cards and the mobile
        // tab bar. Same in both themes so the app keeps one identity.
        ink: {
          DEFAULT: '#111114',
          soft: '#1a1a1f',
          line: '#2a2a31',
          muted: '#8b8b96',
        },
        // Accent: a lime highlight used sparingly on ink surfaces (active nav,
        // hero call-to-action, score ring). Never as body text on white.
        accent: {
          DEFAULT: '#c8f169',
          strong: '#b4e346',
          fg: '#18210a',
        },
        // Graphite neutral. Replaces Tailwind's blue-leaning slate so every
        // page's existing `slate-*` classes pick up the new look.
        slate: {
          50: '#f7f7f6',
          100: '#efefed',
          200: '#e4e4e1',
          300: '#cfcfcb',
          400: '#9e9ea6',
          500: '#6f6f7a',
          600: '#53535d',
          700: '#3e3e46',
          800: '#28282e',
          900: '#18181c',
          950: '#0c0c0f',
        },
        // Iris violet brand.
        brand: {
          50: '#f4f1ff',
          100: '#ebe5ff',
          200: '#d9ceff',
          300: '#bda7ff',
          400: '#9d7bff',
          500: '#7f55f6',
          600: '#6c3ce9',
          700: '#5a2ccb',
          800: '#4a25a5',
          900: '#3d2185',
          950: '#24124f',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '1.75rem',
      },
      boxShadow: {
        // Tailwind v4 names used across the codebase; v3 lacks them.
        '2xs': '0 1px rgb(17 17 20 / 0.04)',
        xs: '0 1px 2px 0 rgb(17 17 20 / 0.05)',
        card: '0 1px 2px 0 rgb(17 17 20 / 0.05), 0 4px 14px -6px rgb(17 17 20 / 0.08)',
        'card-hover': '0 12px 32px -12px rgb(17 17 20 / 0.18), 0 2px 6px -2px rgb(17 17 20 / 0.06)',
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.08)',
        'glass-dark': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        float: '0 18px 40px -12px rgb(17 17 20 / 0.35)',
      },
      spacing: {
        'safe-b': 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
};
