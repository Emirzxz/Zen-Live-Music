/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        zen: {
          dark: '#070709',
          panel: '#121218',
          accent: '#E11D48',
        },
      },
    },
  },
  plugins: [],
}
