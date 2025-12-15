import type { Config } from 'tailwindcss'

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#8B2635', // Main burgundy
          600: '#7a1f2d',
          700: '#691825',
          800: '#58111d',
          900: '#470a15',
        },
        secondary: {
          50: '#faf8f3',
          100: '#f5e6d3',
          200: '#ebcdb0',
          300: '#e1b48d',
          400: '#D4A574', // Main gold
          500: '#b8925a',
          600: '#9c7a4a',
          700: '#80623a',
          800: '#644a2a',
          900: '#48321a',
        },
        accent: {
          50: '#F4E4BC',
          100: '#f0dca8',
          200: '#ecd494',
          300: '#e8cc80',
          400: '#e4c46c',
        },
      },
      fontFamily: {
        heading: ['Playfair Display', 'serif'],
        body: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07)',
        'medium': '0 4px 25px -5px rgba(0, 0, 0, 0.1)',
        'large': '0 10px 40px -10px rgba(0, 0, 0, 0.15)',
      },
      backdropBlur: {
        xs: '2px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
} satisfies Config

