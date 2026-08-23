/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        retroYellow: '#FFE600',
        retroPurple: '#D8B4FE',
        retroBlue: '#3B82F6',
        retroGreen: '#22C55E',
        retroPink: '#FF8DA1',
        retroCyan: '#00F0FF',
      },
      boxShadow: {
        retro: '4px 4px 0px 0px rgba(0,0,0,1)',
        retroLg: '8px 8px 0px 0px rgba(0,0,0,1)',
        retroSm: '2px 2px 0px 0px rgba(0,0,0,1)',
      }
    },
  },
  plugins: [],
}
