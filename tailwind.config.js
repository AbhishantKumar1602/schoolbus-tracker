export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#0f172a',
        },
        editorial: {
          cream: '#FAF8F3',
          parchment: '#F2EDE2',
          card: '#FFFFFF',
          border: '#E6E1D6',
          ink: '#141820',
          muted: '#475569',
          amber: '#D97706',
          'amber-dark': '#B45309',
          cobalt: '#1D4ED8',
          emerald: '#047857',
          crimson: '#DC2626',
        },
      },
    },
  },
  plugins: [],
};
