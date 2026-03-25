import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "'SF Mono'", "'Cascadia Code'", "monospace"],
        display: ["'DM Sans'", "sans-serif"],
      },
      colors: {
        csd: {
          bg: "#0b1120",
          card: "#111827",
          panel: "#0f172a",
          border: "#1e293b",
          "border-light": "#334155",
          accent: "#3b82f6",
          "accent-dim": "#1e3a5f",
          "seed-red": "#ef4444",
          green: "#22c55e",
          amber: "#f59e0b",
        },
      },
      animation: {
        "csd-pulse": "csd-pulse 2s ease-in-out infinite",
      },
      keyframes: {
        "csd-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
