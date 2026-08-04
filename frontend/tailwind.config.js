/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['IBM Plex Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      // ── Carbon flat border radius — square corners everywhere ──────────────
      borderRadius: {
        none:  '0px',
        sm:    '0px',
        DEFAULT:'0px',
        md:    '0px',
        lg:    '0px',
        xl:    '0px',
        '2xl': '0px',
        '3xl': '0px',
        full:  '9999px',   // kept for avatars / pill badges
      },
      // ── No atmospheric shadows — depth expressed through borders ───────────
      boxShadow: {
        sm:     'none',
        DEFAULT:'none',
        md:     'none',
        lg:     'none',
        xl:     'none',
        '2xl':  'none',
        inner:  'none',
        none:   'none',
      },
      // ── Carbon colour palette remap ────────────────────────────────────────
      colors: {
        // --- canvas / surface -------------------------------------------------
        canvas:  '#ffffff',          // pure white
        surface: {
          1: '#f4f4f4',              // card / panel elevation
          2: '#e0e0e0',              // dividers / hairlines
          3: '#c6c6c6',              // disabled borders
        },
        // --- ink (text) -------------------------------------------------------
        ink: {
          DEFAULT: '#161616',        // primary text
          muted:   '#525252',        // secondary text
          subtle:  '#8c8c8c',        // captions / placeholders
          inverse: '#ffffff',        // text on dark backgrounds
        },
        // --- brand accent - solid IBM Blue ------------------------------------
        brand: {
          DEFAULT: '#0f62fe',
          hover:   '#0353e9',
          active:  '#002d9c',
          light:   '#d0e2ff',        // tint for selected rows
        },
        // ── Semantic colours (Carbon-spec) ------------------------------------
        success: {
          DEFAULT: '#24a148',
          bg:      '#defbe6',
          text:    '#044317',
        },
        warning: {
          DEFAULT: '#f1c21b',
          bg:      '#fdf6dd',
          text:    '#3e2800',
        },
        danger: {
          DEFAULT: '#da1e28',
          bg:      '#fff1f1',
          text:    '#750e13',
        },
        info: {
          DEFAULT: '#0043ce',
          bg:      '#edf5ff',
          text:    '#001d6c',
        },

        // ── Legacy slate/indigo remap — keeps existing className references ──
        // Slate grey chain → high-contrast light equivalents
        slate: {
          50:  '#ffffff',   // was: lightest slate
          100: '#f4f4f4',
          200: '#e0e0e0',
          250: '#c6c6c6',
          300: '#8c8c8c',
          400: '#525252',
          500: '#525252',
          600: '#8c8c8c',
          700: '#e0e0e0',
          800: '#f4f4f4',
          900: '#f4f4f4',
          950: '#ffffff',
        },
        // Indigo chain → brand blue
        indigo: {
          50:  '#edf5ff',
          100: '#d0e2ff',
          200: '#a6c8ff',
          300: '#78a9ff',
          400: '#4589ff',
          500: '#0f62fe',
          600: '#0f62fe',
          700: '#0353e9',
          800: '#002d9c',
          900: '#001d6c',
        },
        // Violet → charcoal (secondary CTA)
        violet: {
          500: '#161616',
          600: '#161616',
          700: '#262626',
        },
        // Rose → Carbon red (danger)
        rose: {
          400: '#da1e28',
          500: '#da1e28',
          600: '#da1e28',
        },
        // Emerald → Carbon green (success)
        emerald: {
          400: '#24a148',
          500: '#24a148',
          600: '#198038',
        },
        // Amber → Carbon yellow (warning)
        amber: {
          400: '#f1c21b',
          500: '#d2a106',
        },
      },
      // ── Letter spacing matching Carbon spec ────────────────────────────────
      letterSpacing: {
        body:    '0.16px',
        caption: '0.32px',
        widest:  '0.08em',
      },
      keyframes: {
        'fade-in': {
          '0%':   { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          '0%':   { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'pulse-ring': {
          '0%':   { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(1.5)', opacity: '0' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in':   'fade-in 0.2s ease-out',
        'slide-in':  'slide-in 0.25s ease-out',
        'pulse-ring':'pulse-ring 1.5s ease-out infinite',
        shimmer:     'shimmer 2s linear infinite',
      },
    },
  },
  plugins: [],
}
