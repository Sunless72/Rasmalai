/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
      },
      colors: {
        cream: {
          50: "#fbf8f1",
          100: "#f5f0e6",
          200: "#ede6d6",
          300: "#e2d6c0",
        },
        olive: {
          700: "#3d4a22",
          600: "#4a5c28",
          500: "#556b2f",
          400: "#6b7f3a",
          300: "#8a9a5b",
        },
      },
    },
  },
  plugins: [],
};
