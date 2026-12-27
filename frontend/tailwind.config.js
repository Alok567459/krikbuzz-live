/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      colors: {
        ivory: '#FBF8F3',
        cream: '#FFFDF9',
        beige: '#F4EDE2',
        sand: '#E6DDD0',
        forest: {
          DEFAULT: '#1B4332',
          hover: '#143426',
          soft: '#EAF2EE',
        },
        sage: {
          DEFAULT: '#52796F',
          soft: '#D8E2DC',
        },
        charcoal: {
          DEFAULT: '#1E2420',
          muted: '#525C55',
          subtle: '#7A847D',
        },
      },
      boxShadow: {
        cozy: '0 1px 3px rgba(30, 36, 32, 0.05), 0 8px 24px -12px rgba(27, 67, 50, 0.08)',
      },
    },
  },
  plugins: [],
};
