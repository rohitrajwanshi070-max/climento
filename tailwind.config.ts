import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        midnight: {
          DEFAULT: "#101C2C", // Midnight Navy
          deep: "#0B1220", // Dark background
          raised: "#172437", // Secondary background
        },
        peach: {
          DEFAULT: "#E9BFA8", // Champagne Peach
          soft: "#F1D2C2",
          deep: "#C98F72",
        },
        ivory: "#F8F4ED", // Warm Ivory
        mist: "#94A3B8", // Muted text (use on dark surfaces only)
      },
      fontFamily: {
        display: ["var(--font-manrope)", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      maxWidth: {
        page: "78rem",
      },
    },
  },
  plugins: [],
};

export default config;
