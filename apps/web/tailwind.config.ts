import type { Config } from 'tailwindcss';

export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#0b0f17',
          deep: '#070a10',
          elevated: '#111726',
          card: '#111827',
          subtle: '#0d121f',
        },
        border: {
          subtle: '#1f293d',
          muted: '#1e293b',
          glow: 'rgba(0, 245, 160, 0.4)',
        },
        accent: {
          emerald: '#00F5A0',
          'emerald-hover': '#00df90',
          'emerald-glow': 'rgba(0, 245, 160, 0.25)',
          cyan: '#00D2FF',
          teal: '#14b8a6',
        },
        text: {
          primary: '#FFFFFF',
          secondary: '#94A3B8',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'glow-emerald': '0 0 25px -5px rgba(0, 245, 160, 0.3)',
        'glow-cyan': '0 0 25px -5px rgba(0, 210, 255, 0.25)',
        'card-dark': '0 20px 40px -15px rgba(0, 0, 0, 0.7)',
      },
    },
  },
  plugins: [],
} satisfies Config;
