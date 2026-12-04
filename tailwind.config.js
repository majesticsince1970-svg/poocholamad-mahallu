/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#0E8A62',
          dark: '#073B33',
          gold: '#E9A93A',
          coral: '#EF6B4F',
          violet: '#6D5BD0',
          sky: '#2F80ED',
          cream: '#FBF8F1',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: '#0E8A62',
          foreground: '#FFFFFF',
        },
        secondary: {
          DEFAULT: '#073B33',
          foreground: '#FFFFFF',
        },
        destructive: {
          DEFAULT: '#EF6B4F',
          foreground: '#FFFFFF',
        },
        muted: {
          DEFAULT: '#F1ECE1',
          foreground: '#52655E',
        },
        accent: {
          DEFAULT: '#E9A93A',
          foreground: '#073B33',
        },
        card: {
          DEFAULT: '#FFFFFF',
          foreground: '#0E241E',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Malayalam"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Noto Sans Malayalam"', 'Poppins', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1rem',
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(7, 59, 51, 0.06), 0 1px 3px rgba(7, 59, 51, 0.04)',
      },
    },
  },
  plugins: [],
}
