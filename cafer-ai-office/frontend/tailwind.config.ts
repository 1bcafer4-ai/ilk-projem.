import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#060b1a",
          900: "#0a1128",
          850: "#0d1633",
          800: "#111d40",
          700: "#1a2a57",
          600: "#26396f",
          500: "#34508f",
        },
        accent: { DEFAULT: "#5b8cff", soft: "#8fb0ff" },
      },
      fontFamily: { sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "Roboto", "Helvetica Neue", "Arial", "sans-serif"] },
      boxShadow: { glass: "0 8px 32px rgba(3, 8, 25, 0.45)" },
    },
  },
  plugins: [],
};
export default config;
