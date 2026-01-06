import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { useChatStore } from '../store/chatStore';
import { useDashboardStore } from '../store/dashboardStore';
import type { ChatMessage, ReasoningStep, ChatArtifact } from '../store/types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function ChatSidebar() {
  const {
    messages,
    isOpen,
    isLoading,
    activeWidgetIds,
    addMessage,
    appendToMessage,
    setMessageStreaming,
    setLoading,
    addReasoningStep,
    addArtifactToMessage,
    getContextForAI,
    clearMessages,
  } = useChatStore();

  const { globalTicker, widgets } = useDashboardStore();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when sidebar opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) return;

    // Add user message
    addMessage('user', trimmedInput);
    setInput('');
    setLoading(true);

    try {
      // Create assistant message placeholder
      const assistantMsgId = addMessage('assistant', '');

      // Get context for AI
      const context = getContextForAI();

      const response = await fetch(`${API_BASE}/api/v1/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            ...context.messages,
            { role: 'human', content: trimmedInput }
          ],
          widgets: context.widgets,
          ticker: context.globalTicker || globalTicker,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      // Handle SSE streaming
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const event = JSON.parse(data);
              handleStreamEvent(assistantMsgId, event);
            } catch {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      }

      setMessageStreaming(assistantMsgId, false);
    } catch (error) {
      console.error('Chat error:', error);
      addMessage('assistant', `Error: ${error instanceof Error ? error.message : 'Failed to connect to AI service'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleStreamEvent = (
    messageId: string,
    event: { type: string; content?: string; step?: ReasoningStep; artifact?: Omit<ChatArtifact, 'id'> }
  ) => {
    switch (event.type) {
      case 'message_chunk':
        if (event.content) {
          appendToMessage(messageId, event.content);
        }
        break;
      case 'reasoning_step':
        if (event.step) {
          addReasoningStep(messageId, event.step);
        }
        break;
      case 'artifact':
        if (event.artifact) {
          addArtifactToMessage(messageId, event.artifact);
        }
        break;
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const widgetCount = Object.keys(widgets).length;
  const contextWidgetCount = activeWidgetIds.length > 0 ? activeWidgetIds.length : widgetCount;

  if (!isOpen) return null;

  return (
    <div className="w-96 flex flex-col border-l border-[var(--border-color)] bg-[var(--bg-secondary)] animate-slide-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2">
          <span className="text-lg">🤖</span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">AI Copilot</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {globalTicker ? `Analyzing ${globalTicker}` : 'Ask about your data'}
            </p>
          </div>
        </div>
        <button
          onClick={clearMessages}
          className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
          title="Clear chat"
        >
          <TrashIcon />
        </button>
      </div>

      {/* Context indicator */}
      {widgetCount > 0 && (
        <div className="px-4 py-2 bg-[var(--bg-accent)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2 text-xs">
            <ContextIcon />
            <span className="text-[var(--text-secondary)]">
              {contextWidgetCount} widget{contextWidgetCount !== 1 ? 's' : ''} in context
            </span>
            {globalTicker && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] font-mono text-[var(--text-accent)]">
                {globalTicker}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <EmptyState globalTicker={globalTicker} />
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))
        )}
        {isLoading && <LoadingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-[var(--border-color)]">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={globalTicker ? `Ask about ${globalTicker}...` : 'Ask about your data...'}
            className="flex-1 px-3 py-2 text-sm rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--text-accent)] focus:border-transparent"
            rows={1}
            disabled={isLoading}
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className="px-4 py-2 rounded-lg bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <SendIcon />
          </button>
        </div>
        <p className="mt-2 text-xs text-[var(--text-muted)] text-center">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 ${
          isUser
            ? 'bg-[var(--button-primary-bg)] text-[var(--button-primary-text)]'
            : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
        }`}
      >
        {/* Reasoning steps */}
        {message.reasoning && message.reasoning.length > 0 && (
          <div className="mb-2 space-y-1">
            {message.reasoning.map((step, i) => (
              <ReasoningStepDisplay key={i} step={step} />
            ))}
          </div>
        )}

        {/* Message content */}
        <p className="text-sm whitespace-pre-wrap">
          {message.content}
          {message.isStreaming && <span className="thinking-dots" />}
        </p>

        {/* Artifacts */}
        {message.artifacts && message.artifacts.length > 0 && (
          <div className="mt-2 space-y-2">
            {message.artifacts.map((artifact) => (
              <ArtifactDisplay key={artifact.id} artifact={artifact} />
            ))}
          </div>
        )}

        {/* Citations */}
        {message.citations && message.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {message.citations.map((citation, i) => (
              <span
                key={i}
                className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-accent)] text-[var(--text-accent)]"
              >
                {citation.widgetTitle}
              </span>
            ))}
          </div>
        )}

        {/* Timestamp */}
        <p className={`text-xs mt-1 ${isUser ? 'text-white/60' : 'text-[var(--text-muted)]'}`}>
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}

function ReasoningStepDisplay({ step }: { step: ReasoningStep }) {
  const colors = {
    INFO: 'text-blue-400',
    SUCCESS: 'text-emerald-400',
    WARNING: 'text-amber-400',
    ERROR: 'text-red-400',
  };

  const icons = {
    INFO: '💡',
    SUCCESS: '✓',
    WARNING: '⚠',
    ERROR: '✗',
  };

  return (
    <div className={`flex items-start gap-1.5 text-xs ${colors[step.type]}`}>
      <span>{icons[step.type]}</span>
      <span>{step.message}</span>
    </div>
  );
}

function ArtifactDisplay({ artifact }: { artifact: ChatArtifact }) {
  const { addWidgetFromArtifact } = useDashboardStore();
  const [isPinned, setIsPinned] = useState(artifact.pinned || false);
  const [isExpanded, setIsExpanded] = useState(false);

  const handlePin = () => {
    addWidgetFromArtifact({
      type: artifact.type,
      name: artifact.name,
      description: artifact.description,
      data: artifact.data,
    });
    setIsPinned(true);
  };

  const renderContent = () => {
    if (!artifact.data) return null;

    switch (artifact.type) {
      case 'table':
        return <ArtifactTable data={artifact.data as Record<string, unknown>[] | Record<string, unknown>} />;
      case 'chart':
        return <ArtifactChart data={artifact.data as { labels: string[]; values: number[] }} />;
      case 'text':
        return <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">{String(artifact.data)}</p>;
      default:
        return null;
    }
  };

  return (
    <div className="rounded border border-[var(--border-color)] bg-[var(--bg-secondary)] overflow-hidden">
      <div 
        className="flex items-center justify-between p-2 cursor-pointer hover:bg-[var(--bg-tertiary)]"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm">
            {artifact.type === 'table' && '📊'}
            {artifact.type === 'chart' && '📈'}
            {artifact.type === 'text' && '📝'}
          </span>
          <span className="text-xs font-medium text-[var(--text-secondary)]">{artifact.name}</span>
          <span className="text-xs text-[var(--text-muted)]">
            {isExpanded ? '▼' : '▶'}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePin();
          }}
          disabled={isPinned}
          className={`text-xs px-2 py-0.5 rounded transition-colors ${
            isPinned 
              ? 'bg-emerald-500/20 text-emerald-500' 
              : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
          title={isPinned ? 'Pinned to dashboard' : 'Pin to dashboard'}
        >
          {isPinned ? '✓ Pinned' : '📌 Pin'}
        </button>
      </div>
      
      {artifact.description && (
        <p className="px-2 pb-1 text-xs text-[var(--text-muted)]">{artifact.description}</p>
      )}
      
      {isExpanded && artifact.data !== null && artifact.data !== undefined && (
        <div className="p-2 border-t border-[var(--border-color)] max-h-48 overflow-auto">
          {renderContent()}
        </div>
      )}
    </div>
  );
}

function ArtifactTable({ data }: { data: Record<string, unknown>[] | Record<string, unknown> }) {
  const rows = Array.isArray(data) ? data : [data];
  if (rows.length === 0) return <p className="text-xs text-[var(--text-muted)]">No data</p>;
  
  const columns = Object.keys(rows[0]);
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-[var(--border-color)]">
            {columns.map((col) => (
              <th key={col} className="text-left py-1 px-2 font-medium text-[var(--text-secondary)]">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 10).map((row, i) => (
            <tr key={i} className="border-b border-[var(--border-color)]/50">
              {columns.map((col) => (
                <td key={col} className="py-1 px-2 text-[var(--text-primary)]">
                  {formatCellValue(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 10 && (
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Showing 10 of {rows.length} rows
        </p>
      )}
    </div>
  );
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'number') {
    return value % 1 === 0 ? value.toLocaleString() : value.toFixed(2);
  }
  return String(value);
}

function ArtifactChart({ data }: { data: { labels: string[]; values: number[] } }) {
  if (!data.values || data.values.length === 0) {
    return <p className="text-xs text-[var(--text-muted)]">No data</p>;
  }

  const max = Math.max(...data.values);
  
  return (
    <div className="space-y-1">
      {data.values.slice(0, 8).map((value, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)] w-16 truncate">
            {data.labels?.[i] || `Item ${i + 1}`}
          </span>
          <div className="flex-1 h-4 bg-[var(--bg-tertiary)] rounded overflow-hidden">
            <div 
              className="h-full bg-[var(--text-accent)] rounded"
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
          <span className="text-xs text-[var(--text-secondary)] w-12 text-right">
            {formatCellValue(value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ globalTicker }: { globalTicker: string }) {
  const suggestions = globalTicker
    ? [
        `What's the outlook for ${globalTicker}?`,
        `Analyze the technicals for ${globalTicker}`,
        `Show me the key metrics for ${globalTicker}`,
      ]
    : [
        'Enter a ticker symbol to start analysis',
        'Ask me to compare multiple stocks',
        'Request a portfolio risk assessment',
      ];

  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-4">
      <span className="text-4xl mb-4">💬</span>
      <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">
        Start a conversation
      </h3>
      <p className="text-xs text-[var(--text-muted)] mb-4">
        Ask questions about your trading data or request analysis
      </p>
      <div className="space-y-2 w-full">
        {suggestions.map((suggestion, i) => (
          <button
            key={i}
            className="w-full text-left text-xs px-3 py-2 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-primary)] transition-colors"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}

function LoadingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="bg-[var(--bg-tertiary)] rounded-lg px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--text-accent)] animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 rounded-full bg-[var(--text-accent)] animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 rounded-full bg-[var(--text-accent)] animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <span className="text-xs text-[var(--text-muted)]">Thinking...</span>
        </div>
      </div>
    </div>
  );
}

// Icons
function TrashIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}

function ContextIcon() {
  return (
    <svg className="w-3.5 h-3.5 text-[var(--text-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
  );
}
