/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#070B12",
        surface: "#121923",
        ink: "#E7EEF8",
        muted: "#8EA0B8",
        line: "#243044",
        accent: "#7CBAFF",
        up: "#3DDC97",
        down: "#FF5D73",
      },
      boxShadow: {
        card: "0 12px 32px rgba(0, 0, 0, 0.28)",
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
