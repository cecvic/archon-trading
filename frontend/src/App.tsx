import { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { SymbolSearch } from './components/SymbolSearch';
import { AgentCard } from './components/AgentCard';
import { ConsensusPanel } from './components/ConsensusPanel';
import { useAnalysis } from './hooks/useAnalysis';
import { useTheme } from './hooks/useTheme';
import { api } from './lib/api';

function App() {
  const { theme, toggleTheme } = useTheme();
  const [apiStatus, setApiStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');
  
  const {
    status,
    symbol,
    agents,
    activeAgent,
    consensus,
    error,
    analyze,
    reset,
  } = useAnalysis();

  // Check API health on mount
  useEffect(() => {
    const checkHealth = async () => {
      try {
        await api.health();
        setApiStatus('connected');
      } catch {
        setApiStatus('disconnected');
      }
    };
    
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSearch = useCallback((searchSymbol: string) => {
    analyze(searchSymbol);
  }, [analyze]);

  const isLoading = status === 'loading' || status === 'streaming';

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      <Header 
        theme={theme} 
        onThemeToggle={toggleTheme}
        apiStatus={apiStatus}
      />

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Search Section */}
        <section className="mb-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
              Multi-Agent Stock Analysis
            </h2>
            <p className="text-[var(--text-tertiary)] max-w-xl mx-auto">
              Four specialized AI agents analyze fundamentals, technicals, sentiment, and risk 
              to deliver transparent, explainable trading intelligence.
            </p>
          </div>
          
          <SymbolSearch 
            onSearch={handleSearch}
            isLoading={isLoading}
            disabled={apiStatus === 'disconnected'}
          />

          {apiStatus === 'disconnected' && (
            <div className="mt-4 text-center">
              <p className="text-sm text-red-500">
                ⚠️ API is offline. Start the backend with: <code className="bg-[var(--bg-tertiary)] px-2 py-1 rounded">archon serve</code>
              </p>
            </div>
          )}
        </section>

        {/* Error Display */}
        {error && (
          <div className="mb-8 p-4 rounded-xl bg-red-500/10 border border-red-500/30 animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="text-2xl">⚠️</span>
              <div>
                <p className="font-medium text-red-500">Analysis Error</p>
                <p className="text-sm text-red-400">{error}</p>
              </div>
              <button 
                onClick={reset}
                className="ml-auto px-3 py-1 text-sm rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Results Section */}
        {(status !== 'idle' || consensus) && (
          <section className="animate-slide-up">
            {/* Symbol Badge */}
            {symbol && (
              <div className="flex items-center justify-center gap-3 mb-8">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--border-color)]" />
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                  <span className="text-2xl">📊</span>
                  <span className="font-mono font-bold text-xl text-[var(--text-primary)]">
                    {symbol}
                  </span>
                  {isLoading && (
                    <span className="w-4 h-4 border-2 border-[var(--text-accent)] border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--border-color)]" />
              </div>
            )}

            {/* Agent Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <AgentCard 
                agent="oracle"
                analysis={agents.oracle}
                isActive={activeAgent === 'oracle'}
              />
              <AgentCard 
                agent="quant"
                analysis={agents.quant}
                isActive={activeAgent === 'quant'}
              />
              <AgentCard 
                agent="pulse"
                analysis={agents.pulse}
                isActive={activeAgent === 'pulse'}
              />
              <AgentCard 
                agent="sentinel"
                analysis={agents.sentinel}
                isActive={activeAgent === 'sentinel'}
              />
            </div>

            {/* Consensus Panel */}
            <ConsensusPanel 
              result={consensus}
              isLoading={status === 'loading' && !consensus}
            />
          </section>
        )}

        {/* Empty State */}
        {status === 'idle' && !consensus && (
          <section className="mt-16 text-center">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto">
              <div className="p-6 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                <span className="text-3xl">🔮</span>
                <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">Oracle</p>
                <p className="text-xs text-[var(--text-muted)]">Fundamentals</p>
              </div>
              <div className="p-6 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                <span className="text-3xl">📊</span>
                <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">Quant</p>
                <p className="text-xs text-[var(--text-muted)]">Technicals</p>
              </div>
              <div className="p-6 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                <span className="text-3xl">📰</span>
                <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">Pulse</p>
                <p className="text-xs text-[var(--text-muted)]">Sentiment</p>
              </div>
              <div className="p-6 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                <span className="text-3xl">🛡️</span>
                <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">Sentinel</p>
                <p className="text-xs text-[var(--text-muted)]">Risk</p>
              </div>
            </div>
            <p className="mt-8 text-[var(--text-muted)]">
              Enter a stock symbol above to see transparent AI reasoning
            </p>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 py-8 border-t border-[var(--border-color)]">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm text-[var(--text-muted)]">
            Built on <a href="https://openbb.co" target="_blank" rel="noopener noreferrer" className="text-[var(--text-accent)] hover:underline">OpenBB</a> • 
            Glass-box AI for transparent trading decisions
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
