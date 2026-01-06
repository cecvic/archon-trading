import type { Theme } from '../types';

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  return (
    <button
      onClick={onToggle}
      className={`
        relative w-14 h-7 rounded-full transition-colors duration-300
        ${theme === 'dark' ? 'bg-[var(--bg-tertiary)]' : 'bg-[var(--button-secondary-bg)]'}
        border border-[var(--border-color)]
        focus:outline-none focus:ring-2 focus:ring-[var(--text-accent)]/50
      `}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      <div
        className={`
          absolute top-1 w-5 h-5 rounded-full transition-all duration-300
          flex items-center justify-center text-xs
          ${theme === 'dark' 
            ? 'left-1 bg-slate-700' 
            : 'left-7 bg-amber-400'
          }
        `}
      >
        {theme === 'dark' ? '🌙' : '☀️'}
      </div>
    </button>
  );
}
