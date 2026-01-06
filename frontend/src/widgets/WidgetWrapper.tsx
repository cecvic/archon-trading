import { type ReactNode, useState } from 'react';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface WidgetWrapperProps {
  widget: WidgetData;
  children: ReactNode;
  onRefresh?: () => void;
}

export function WidgetWrapper({ widget, children, onRefresh }: WidgetWrapperProps) {
  const { removeWidget, isEditMode } = useDashboardStore();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="h-full flex flex-col bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-color)] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-tertiary)] cursor-move widget-drag-handle">
        <div className="flex items-center gap-2 min-w-0">
          <WidgetIcon type={widget.type} />
          <h3 className="text-sm font-medium text-[var(--text-primary)] truncate">
            {widget.title}
          </h3>
          {widget.loading && (
            <div className="w-3 h-3 border-2 border-[var(--text-accent)] border-t-transparent rounded-full animate-spin" />
          )}
        </div>

        <div className="flex items-center gap-1">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={widget.loading}
              className="p-1 rounded hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              title="Refresh"
            >
              <RefreshIcon />
            </button>
          )}
          
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-1 rounded hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            title="Settings"
          >
            <SettingsIcon />
          </button>

          {isEditMode && (
            <button
              onClick={() => removeWidget(widget.id)}
              className="p-1 rounded hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-500 transition-colors"
              title="Remove widget"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </div>

      {showSettings && (
        <WidgetSettings widget={widget} onClose={() => setShowSettings(false)} />
      )}

      <div className="flex-1 overflow-auto p-3">
        {widget.error ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <span className="text-2xl">⚠️</span>
              <p className="text-sm text-red-500 mt-2">{widget.error}</p>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function WidgetSettings({ widget, onClose }: { widget: WidgetData; onClose: () => void }) {
  const { updateWidgetParameter } = useDashboardStore();

  return (
    <div className="px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-[var(--text-muted)] uppercase">Parameters</span>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <CloseIcon />
        </button>
      </div>
      <div className="space-y-2">
        {Object.entries(widget.parameters).map(([key, param]) => (
          <div key={key} className="flex items-center gap-2">
            <label className="text-xs text-[var(--text-secondary)] w-20">{param.name}</label>
            {param.type === 'select' && param.options ? (
              <select
                value={param.value}
                onChange={(e) => updateWidgetParameter(widget.id, key, e.target.value)}
                className="flex-1 text-xs px-2 py-1 rounded bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-[var(--text-primary)]"
              >
                {param.options.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            ) : (
              <input
                type={param.type === 'number' ? 'number' : 'text'}
                value={param.value}
                onChange={(e) => updateWidgetParameter(widget.id, key, e.target.value)}
                className="flex-1 text-xs px-2 py-1 rounded bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-[var(--text-primary)]"
              />
            )}
            {param.linked && (
              <span className="text-[var(--text-accent)]" title="Linked to global ticker">🔗</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function WidgetIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    'agent-analysis': '🤖',
    'price-chart': '📈',
    'data-table': '📊',
    'news-feed': '📰',
    'metrics': '📋',
    'consensus': '🎯',
  };
  return <span className="text-sm">{icons[type] || '📦'}</span>;
}

function RefreshIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
