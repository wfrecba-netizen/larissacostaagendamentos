/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fdf5f3",
          100: "#fbe8e3",
          200: "#f6cdc3",
          300: "#eea793",
          400: "#e27a5e",
          500: "#cf5a3c",
          600: "#b5452c",
          700: "#943826",
          800: "#783023",
          900: "#642c21"
        }
      }
    }
  },
  plugins: []
};
