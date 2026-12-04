/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F7F8F3',
        surface: '#FFFFFF',
        forest: '#123C32',
        emerald: {
          DEFAULT: '#047857',
          deep: '#064E3B',
          soft: '#DCEFE5',
        },
        muted: '#52665E',
        hairline: '#D8E5DE',
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 2px 20px rgba(18, 60, 50, 0.045)',
        lift: '0 14px 36px rgba(6, 78, 59, 0.10)',
      },
      letterSpacing: {
        luxe: '0.24em',
      },
    },
  },
  plugins: [],
}
