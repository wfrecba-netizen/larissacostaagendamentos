/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Dourado: cor de destaque (botões, links, seleção).
        gold: {
          50: "#fbf8f0",
          100: "#f5edd7",
          200: "#e9d7a8",
          300: "#dcc078",
          400: "#cca84f",
          500: "#b8903a",
          600: "#9a742e",
          700: "#7a5a24",
          800: "#5f461d",
          900: "#4d3818"
        }
      },
      fontFamily: {
        playfair: ["var(--font-playfair)", "serif"],
        pinyon: ["var(--font-pinyon)", "cursive"],
        cormorant: ["var(--font-cormorant)", "serif"]
      }
    }
  },
  plugins: []
};
