/** @type {import('tailwindcss').Config} */
// Design tokens live here so every screen draws from the same small set of
// colors, fonts and radii. Use these names (bg-brand-600, text-status-critical)
// instead of one-off hex values in components.
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef5fe',
          100: '#cce3fd',
          200: '#9dc8f7',
          300: '#6aabf1',
          400: '#338ced',
          500: '#257de0',
          600: '#2370cd',
          700: '#1b64be',
          800: '#1757ac',
          900: '#0e3d7e',
        },
        // Chart series colors, in a fixed order validated for color-blind safety.
        series: {
          1: '#257de0',
          2: '#f47230',
        },
        // Reserved for state (risk zones). Always pair with an icon and a label.
        status: {
          good: '#0aac23',
          warning: '#fbb315',
          serious: '#f18a59',
          critical: '#dc3c3d',
        },
      },
    },
  },
  plugins: [],
};
