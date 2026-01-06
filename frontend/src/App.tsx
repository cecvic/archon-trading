import { useState, useEffect } from 'react';
import { Dashboard } from './components/Dashboard';
import { ChatSidebar } from './components/ChatSidebar';
import { useTheme } from './hooks/useTheme';
import { useChatStore } from './store/chatStore';
import { api } from './lib/api';

function App() {
  const { theme, toggleTheme } = useTheme();
  const { isOpen: isChatOpen, toggleChat } = useChatStore();
  const [apiStatus, setApiStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');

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

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-primary)]">
      <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-purple-500 via-blue-500 to-cyan-500 flex items-center justify-center">
            <span className="text-lg">🏛️</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)]">Archon</h1>
            <p className="text-xs text-[var(--text-muted)]">Glass-Box Trading Intelligence</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              apiStatus === 'connected' ? 'bg-emerald-500' : 
              apiStatus === 'disconnected' ? 'bg-red-500' : 'bg-amber-500'
            }`} />
            <span className="text-xs text-[var(--text-muted)]">
              {apiStatus === 'connected' ? 'API Connected' : 
               apiStatus === 'disconnected' ? 'API Offline' : 'Checking...'}
            </span>
          </div>

          <button
            onClick={toggleChat}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors ${
              isChatOpen 
                ? 'bg-[var(--text-accent)] text-white' 
                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]'
            }`}
          >
            <ChatIcon />
            <span className="text-sm">AI Copilot</span>
          </button>

          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-[var(--bg-tertiary)] hover:bg-[var(--bg-primary)] transition-colors"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? '🌙' : '☀️'}
          </button>

          <a
            href="https://github.com/cecvic/archon-trading"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors"
          >
            <GithubIcon />
          </a>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <Dashboard />
        <ChatSidebar />
      </div>

      {apiStatus === 'disconnected' && (
        <div className="px-4 py-2 bg-red-500/10 border-t border-red-500/30 text-center">
          <p className="text-sm text-red-400">
            ⚠️ Backend offline. Run: <code className="bg-[var(--bg-tertiary)] px-2 py-0.5 rounded">cd archon && source .venv/bin/activate && python -m archon.cli serve</code>
          </p>
        </div>
      )}
    </div>
  );
}

function ChatIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="currentColor" viewBox="0 0 24 24">
      <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
    </svg>
  );
}

export default App;
