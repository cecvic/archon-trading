import { useState, useCallback, type FormEvent, type KeyboardEvent } from 'react';

interface SymbolSearchProps {
  onSearch: (symbol: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
}

// Common stock symbols for suggestions
const popularSymbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'TSLA', 'META', 'AMD'];

export function SymbolSearch({ onSearch, isLoading, disabled }: SymbolSearchProps) {
  const [value, setValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const handleSubmit = useCallback((e: FormEvent) => {
    e.preventDefault();
    const symbol = value.trim().toUpperCase();
    if (symbol && !isLoading && !disabled) {
      onSearch(symbol);
    }
  }, [value, onSearch, isLoading, disabled]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setValue('');
      (e.target as HTMLInputElement).blur();
    }
  }, []);

  const handleQuickSelect = useCallback((symbol: string) => {
    setValue(symbol);
    onSearch(symbol);
  }, [onSearch]);

  const isValid = value.trim().length > 0 && value.trim().length <= 5;

  return (
    <div className="w-full max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="relative">
        <div 
          className={`
            flex items-center gap-3 px-4 py-3 rounded-xl
            bg-[var(--bg-secondary)] border-2 transition-all duration-200
            ${isFocused 
              ? 'border-[var(--text-accent)] shadow-lg shadow-[var(--text-accent)]/10' 
              : 'border-[var(--border-color)]'
            }
          `}
        >
          {/* Search Icon */}
          <svg 
            className="w-5 h-5 text-[var(--text-muted)]" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" 
            />
          </svg>

          {/* Input */}
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder="Enter stock symbol (e.g., NVDA)"
            disabled={disabled}
            className={`
              flex-1 bg-transparent text-lg font-mono font-semibold
              text-[var(--text-primary)] placeholder:text-[var(--text-muted)]
              focus:outline-none tracking-wider
              ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
            maxLength={5}
            autoComplete="off"
            spellCheck={false}
          />

          {/* Loading indicator or submit button */}
          {isLoading ? (
            <div className="w-8 h-8 flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-[var(--text-accent)] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <button
              type="submit"
              disabled={!isValid || disabled}
              className={`
                px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200
                ${isValid && !disabled
                  ? 'bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:opacity-90'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed'
                }
              `}
            >
              Analyze
            </button>
          )}
        </div>
      </form>

      {/* Quick select chips */}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <span className="text-xs text-[var(--text-muted)]">Quick:</span>
        {popularSymbols.map((symbol) => (
          <button
            key={symbol}
            onClick={() => handleQuickSelect(symbol)}
            disabled={isLoading || disabled}
            className={`
              px-3 py-1 text-xs font-mono font-medium rounded-md
              transition-all duration-150
              ${isLoading || disabled
                ? 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed'
                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--text-accent)] hover:text-white'
              }
            `}
          >
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
