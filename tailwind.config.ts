import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "#09090B",
        elevated: "#18181B",
        panel: "#121215",
        line: "#27272A",
        accent: { DEFAULT: "#6366F1", hover: "#818CF8", fg: "#C7D2FE" },
        fg: { DEFAULT: "#F4F4F5", muted: "#D4D4D8", subtle: "#A1A1AA", faint: "#71717A" },
        correct: "#34D399",
        error: "#FB7185",
        danger: { DEFAULT: "#E11D48", hover: "#F43F5E" },
        warning: "#FCD34D",
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
        "3xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        ring: {
          "0%": { transform: "scale(1)", opacity: "0.6" },
          "100%": { transform: "scale(1.9)", opacity: "0" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
        ring: "ring 1.4s ease-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
