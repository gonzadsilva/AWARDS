/** @type {import('tailwindcss').Config} */
// Paleta oficial del canal de LuKaQuu:
//   #101110 fondo · #878787 gris · #FFFFFF blanco · #519A5E verde · #2A783A verde oscuro
// (Los nombres "neon", "forest", "gold" se mantienen por compatibilidad con el código;
//  sus valores ahora son los de la paleta del canal.)
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        neon: {
          DEFAULT: '#519A5E', // verde principal (acentos, textos destacados, bordes)
          soft: '#519A5E',
          dim: '#2A783A',
        },
        brand: {
          DEFAULT: '#2A783A', // verde oscuro (botones, rellenos)
          light: '#519A5E',
        },
        forest: '#2A783A',
        abyss: '#101110', // fondo
        graphite: '#171917', // superficie de tarjetas (fondo levemente aclarado)
        snow: '#FFFFFF',
        mist: '#878787', // gris del canal
        // Premios / ganadores: acabado "platino" (blanco + gris de la paleta)
        gold: {
          DEFAULT: '#FFFFFF',
          soft: '#FFFFFF',
          deep: '#878787',
        },
      },
      fontFamily: {
        display: ['"Unbounded Variable"', 'Unbounded', 'system-ui', 'sans-serif'],
        sans: ['"Manrope Variable"', 'Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 0 1px rgba(81,154,94,.35), 0 8px 24px -8px rgba(81,154,94,.35)',
        'neon-lg': '0 0 0 1px rgba(81,154,94,.55), 0 12px 40px -10px rgba(81,154,94,.55)',
        gold: '0 0 0 1px rgba(255,255,255,.35), 0 12px 40px -10px rgba(255,255,255,.25)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        floaty: {
          '0%, 100%': { transform: 'translate3d(0,0,0)' },
          '50%': { transform: 'translate3d(0,-10px,0)' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        shimmer: 'shimmer 6s linear infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        'spin-slow': 'spinSlow 60s linear infinite',
      },
    },
  },
  plugins: [],
};
