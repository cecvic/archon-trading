/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary backgrounds
        'bg-primary': 'var(--bg-primary)',
        'bg-secondary': 'var(--bg-secondary)',
        'bg-tertiary': 'var(--bg-tertiary)',
        
        // Text colors
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-tertiary': 'var(--text-tertiary)',
        'text-muted': 'var(--text-muted)',
        'text-accent': 'var(--text-accent)',
        
        // Borders
        'border-default': 'var(--border-color)',
        'border-accent': 'var(--border-accent)',
        
        // Buttons
        'button-primary': 'var(--button-primary-bg)',
        'button-secondary': 'var(--button-secondary-bg)',
        'button-neutral': 'var(--button-neutral-bg)',
        
        // Agent colors
        'agent-oracle': '#8b5cf6',
        'agent-quant': '#3b82f6',
        'agent-pulse': '#f59e0b',
        'agent-sentinel': '#ef4444',
        
        // Sentiment colors
        'bullish': '#10b981',
        'bearish': '#ef4444',
        'neutral': '#6b7280',
      },
      fontFamily: {
        mono: ['Fira Code', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
