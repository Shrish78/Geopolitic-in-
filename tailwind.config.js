export default {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0B1524",
          900: "#132238",
          800: "#192B40",
          700: "#20354F",
          border: "#293B50"
        },
        gold: {
          DEFAULT: "#E6BD72",
          soft: "#F0CA84",
          muted: "#C49D56",
          deep: "#9E762A"
        },
        steel: {
          DEFAULT: "#779AB8",
          light: "#9BB8D0",
          dark: "#4F7291"
        },
        ivory: {
          DEFAULT: "#F1F0EB",
          muted: "#B2BDCA",
          paper: "#F4F2EC"
        }
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"]
      },
      boxShadow: {
        editorial: "0 12px 32px -12px rgba(4, 10, 20, 0.45)",
        card: "0 4px 18px -6px rgba(4, 10, 20, 0.35)"
      }
    }
  },
  plugins: []
};
