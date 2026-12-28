/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Des formes plus rondes, réglées une fois pour toute l'application.
      borderRadius: { lg: '14px', xl: '18px', '2xl': '26px' },
    },
  },
  plugins: [],
}