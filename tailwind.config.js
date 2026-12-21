/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        neon: {
          DEFAULT: '#39FF14',
          soft: '#7DFF63',
          dim: '#2BC40F',
        },
        forest: '#102A18',
        abyss: '#080B09',
        graphite: '#171B18',
        snow: '#F5F5F5',
        gold: {
          DEFAULT: '#F5C542',
          soft: '#FFE08A',
          deep: '#B8860B',
        },
      },
      fontFamily: {
        display: ['"Unbounded Variable"', 'Unbounded', 'system-ui', 'sans-serif'],
        sans: ['"Manrope Variable"', 'Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 0 1px rgba(57,255,20,.35), 0 0 24px rgba(57,255,20,.25)',
        'neon-lg': '0 0 0 1px rgba(57,255,20,.5), 0 0 48px rgba(57,255,20,.35)',
        gold: '0 0 0 1px rgba(245,197,66,.5), 0 0 48px rgba(245,197,66,.35)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        shimmer: 'shimmer 6s linear infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 3.5s ease-in-out infinite',
        'spin-slow': 'spinSlow 40s linear infinite',
      },
    },
  },
  plugins: [],
};
