export default {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#080E15",
        charcoal: "#101923",
        deepteal: "#12313A",
        tealaccent: "#247C83",
        burntamber: "#E99A38",
        warmorange: "#F2A64A",
        softwhite: "#F3F2ED",
        mutedslate: "#AAB6C0",
        editorial: {
          ink: "#111111",
          red: "#C81E1E",
          redDark: "#991B1B",
          yellow: "#FDE047",
          paper: "#FFFFFF",
          surface: "#F8F8F7",
          border: "#E5E7EB"
        }
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"]
      },
      boxShadow: {
        editorial: "0 10px 28px -12px rgba(8, 14, 21, 0.25)",
        card: "0 2px 10px -4px rgba(8, 14, 21, 0.14)"
      }
    }
  },
  plugins: []
};
