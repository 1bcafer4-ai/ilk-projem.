/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#0b1524', 900: '#101D31', 800: '#182A43', 700: '#21385a', 600: '#2c4770', 500: '#3d5c8a' },
        gold: { 300: '#f7dd96', 400: '#F0C75E', 500: '#d9ad3f', 600: '#b88d25' },
        ink: { 100: '#f4f6fa', 300: '#c3cddd', 400: '#97a5bb', 500: '#6f7f98' },
        ok: { 400: '#4ade80', 500: '#22c55e' },
        bad: { 400: '#f87171' },
        sky: { 400: '#5aa9f0' },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,.25), 0 8px 24px -12px rgba(0,0,0,.45)',
        glow: '0 0 0 1px rgba(240,199,94,.35), 0 8px 30px -10px rgba(240,199,94,.35)',
      },
    },
  },
  plugins: [],
};
