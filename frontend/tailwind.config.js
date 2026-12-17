/** Design tokens from docs/design-system.md */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F6F5F1",
        surface: "#FFFFFF",
        ink: "#111827",
        graphite: { DEFAULT: "#4B5563", light: "#9CA3AF", line: "#E5E7EB" },
        signal: { DEFAULT: "#1D4ED8", soft: "#DBEAFE" },
        caution: { DEFAULT: "#B45309", soft: "#FEF3C7" },
        danger: { DEFAULT: "#B91C1C", soft: "#FEE2E2" },
        verified: { DEFAULT: "#047857", soft: "#D1FAE5" },
        blueprint: "#EEF2FF",
      },
      fontFamily: {
        serif: ['"Source Serif 4"', "Georgia", "serif"],
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
      borderRadius: { sm: "2px", DEFAULT: "6px", md: "6px" },
      maxWidth: { page: "1200px", prose: "68ch" },
    },
  },
  plugins: [],
};
